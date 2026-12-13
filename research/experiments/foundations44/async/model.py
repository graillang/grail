"""Executable model of the proposed suspension rules (see README, "Proposal").

Tasks are generators that yield requests, and every request is answered with a value: a wait
never ends a task. A scope carries a cancel flag and a deadline; once either applies, every later
wait in it answers CANCELLED or TIMED_OUT at once (sticky). `shield` gives cleanup its own short
deadline. The scheduler is deterministic per seed: it picks among ready tasks with
random.Random(seed), advances a virtual clock only when nothing is ready, and reports a deadlock,
naming each wait, when nothing is ready and no timer can fire. This models rules, not Grail's
runtime: one worker and no real I/O.
"""
import random

CANCELLED, TIMED_OUT, OK = 'Cancelled', 'TimedOut', 'ok'


class Scope:
    def __init__(self, parent=None, deadline=None):
        self.parent, self.deadline, self.cancelled = parent, deadline, False

    def stop(self, now):
        s = self
        while s:
            if s.cancelled:
                return CANCELLED
            if s.deadline is not None and now >= s.deadline:
                return TIMED_OUT
            s = s.parent
        return None

    def deadlines(self):
        s = self
        while s:
            if s.deadline is not None:
                yield s.deadline
            s = s.parent


class Task:
    def __init__(self, name, gen, scope, parent=None):
        self.name, self.gen, self.scope, self.parent = name, gen, scope, parent
        self.shields, self.wait, self.result, self.children = [], None, None, None

    def stop(self, now):
        if self.shields:
            return TIMED_OUT if now >= self.shields[-1] else None
        return self.scope.stop(now)

    def deadlines(self):
        return [self.shields[-1]] if self.shields else list(self.scope.deadlines())


def run(main, seed=None, yield_policy='back', max_steps=100000):
    """Runs `main()`; returns (outcome, virtual end time, trace). outcome is the result,
    ('deadlock', waits) or ('livelock', steps)."""
    rng, now, trace = random.Random(seed), 0, []
    root = Task('main', main(), Scope())
    ready, blocked = [(root, None)], []
    for step in range(max_steps):
        for t in list(blocked):  # wake what a timer, a message or a stop now answers
            kind, arg = t.wait
            answer = t.stop(now) if kind != 'join' else None
            if answer is None and kind == 'sleep' and now >= arg:
                answer = OK
            if answer is None and kind == 'recv' and arg:
                answer = arg.pop(0)
            if answer is None and kind == 'join' and all(c.result is not None for c in t.children):
                answer = [c.result for c in t.children]
            if answer is not None:
                blocked.remove(t)
                ready.append((t, answer))
        if not ready:
            times = [t.wait[1] for t in blocked if t.wait[0] == 'sleep']
            times += [d for t in blocked if t.wait[0] != 'join' for d in t.deadlines()]
            later = [x for x in times if x > now]
            if not later:
                return ('deadlock', sorted(f'{t.name}:{t.wait[0]}' for t in blocked)), now, trace
            now = min(later)
            continue
        i = rng.randrange(len(ready)) if seed is not None else 0
        task, answer = ready.pop(i)
        trace.append((now, task.name, str(answer)))
        try:
            req = task.gen.send(answer)
        except StopIteration as done:
            task.result = done.value if done.value is not None else OK
            if task is root:
                return task.result, now, trace
            continue
        kind = req[0]
        stop = task.stop(now) if kind in ('sleep', 'recv', 'send', 'work', 'yield') else None
        if stop:
            ready.append((task, stop))
        elif kind == 'work':  # CPU time on the one worker, then a cancellation check
            now += req[1]
            ready.append((task, task.stop(now) or OK))
        elif kind == 'yield':
            ready.insert(0 if yield_policy == 'front' else len(ready), (task, OK))
        elif kind == 'send':
            req[1].append(req[2])
            ready.append((task, OK))
        elif kind == 'sleep':
            task.wait = ('sleep', now + req[1])
            blocked.append(task)
        elif kind == 'recv':
            task.wait = ('recv', req[1])
            blocked.append(task)
        elif kind == 'shield':
            task.shields.append(now + req[1])
            ready.append((task, OK))
        elif kind == 'unshield':
            task.shields.pop()
            ready.append((task, OK))
        elif kind == 'scope':  # ('scope', relative deadline or None, {name: generator})
            scope = Scope(task.scope, None if req[1] is None else now + req[1])
            task.children = [Task(n, g, scope, task) for n, g in req[2].items()]
            ready.extend((c, None) for c in task.children)
            task.wait = ('join', None)
            blocked.append(task)
        else:
            raise ValueError(req)
    return ('livelock', max_steps), now, trace


def pipeline(log, flush_ms):
    """A producer, a consumer that commits in pairs and a CPU loop, under a 35 ms scope deadline."""
    ch = []

    def producer():
        for i in range(1, 7):
            if (yield ('sleep', 10)) != OK or (yield ('send', ch, i)) != OK:
                break
            log['sent'] += 1

    def consumer():
        log['acquired'] += 1
        got = []
        while True:
            r = yield ('recv', ch)
            if r in (CANCELLED, TIMED_OUT):
                log['returned'] += len(got)  # unfinished input goes back; nothing is lost
                yield ('shield', 5)  # cleanup may wait, for at most 5 ms
                yield ('sleep', flush_ms)
                yield ('unshield',)
                log['released'] += 1
                return r
            got.append(r)
            if len(got) == 2:
                log['processed'] += 2
                got = []

    def spinner():
        while (yield ('work', 3)) == OK:
            pass

    def main():
        return (yield ('scope', 35, {'producer': producer(), 'consumer': consumer(), 'spinner': spinner()}))
    return main, ch


def scope_of(children, deadline=None):
    def main():
        return (yield ('scope', deadline, children()))
    return main


def check():
    """Returns (summary lines, failures)."""
    lines, bad = [], []
    traces, latest, returned = set(), 0, 0
    for flush in (3, 8):
        for seed in range(200):
            runs = []
            for replay in range(2):
                log = dict(sent=0, processed=0, returned=0, acquired=0, released=0)
                main, ch = pipeline(log, flush)
                out, end, trace = run(main, seed)
                runs.append(trace)
                if log['sent'] != log['processed'] + log['returned'] + len(ch):
                    bad.append(f'model: seed {seed} lost input {log}')
                latest = max(latest, end)
                returned += replay == 0 and log['returned'] > 0
                # Bound: deadline 35 + longest stretch without a suspension point (3) + shield (5).
                if log['released'] != log['acquired'] or end > 43:
                    bad.append(f'model: seed {seed} cleanup {log} end {end}')
            if runs[0] != runs[1]:
                bad.append(f'model: seed {seed} is not reproducible')
            traces.add(tuple(runs[0]))
    lines.append(f'model pipeline: 400 seeded runs, {len(traces)} distinct schedules, each replayed '
                 f'exactly; input conserved ({returned} runs handed back unfinished input), cleanup ran, '
                 f'last task ended at {latest} ms (bound: deadline 35 + work slice 3 + shield 5)')

    flag = []

    def waiter():
        while not flag:
            yield ('yield',)

    def setter():
        flag.append(1)
        yield ('yield',)
    spin = {}
    for policy in ('front', 'back'):
        flag.clear()
        spin[policy] = run(scope_of(lambda: {'waiter': waiter(), 'setter': setter()}),
                           yield_policy=policy, max_steps=5000)[0]
    if spin['front'] != ('livelock', 5000) or spin['back'] != [OK, OK]:
        bad.append(f'model: yield {spin}')
    lines.append('model yield: spin-wait livelocks when a yield re-runs first (0.6), ends when it queues behind')

    a, b = [], []

    def left():
        yield ('send', b, (yield ('recv', a)))

    def right():
        yield ('send', a, (yield ('recv', b)))
    dead = run(scope_of(lambda: {'left': left(), 'right': right()}))[0]
    if dead != ('deadlock', ['left:recv', 'main:join', 'right:recv']):
        bad.append(f'model: deadlock {dead}')

    def sleeper():
        return (yield ('sleep', 50))

    def inner():
        return (yield ('scope', 100, {'sleeper': sleeper()}))
    nested = run(scope_of(lambda: {'inner': inner()}, 20))
    hour = run(scope_of(lambda: {'sleeper': (lambda: (yield ('sleep', 3_600_000)))()}))
    if nested[:2] != ([[TIMED_OUT]], 20) or hour[:2] != ([OK], 3_600_000):
        bad.append(f'model: deadlines {nested[:2]} {hour[:2]}')
    lines.append(f'model: crossed receives report {dead[1]}; an outer 20 ms deadline ends an inner '
                 '100 ms scope at 20; a 1 h sleep takes 0 wall time')
    return lines, sorted(set(bad))[:5]


if __name__ == '__main__':
    out, failures = check()
    print('\n'.join(out + failures))
