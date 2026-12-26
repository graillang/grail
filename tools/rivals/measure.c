// measure OUT CMD ARGS...: runs CMD and writes one JSON line to OUT with its CPU time (getrusage of
// the child and everything it waited for), wall time, peak RSS and the user-space instructions it
// and all its threads and children retired (perf_event_open, inherited; -1 when the kernel refuses).
// Used by tools/bench-rivals.mjs, compile-rivals.mjs and sched-rivals.mjs: on a loaded host CPU
// time and instruction counts compare programs; wall time does not.
#define _GNU_SOURCE
#include <linux/perf_event.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

static int read_pmu_type(const char *path) {
    FILE *f = fopen(path, "r");
    if (!f) return -1;
    int t = -1;
    if (fscanf(f, "%d", &t) != 1) t = -1;
    fclose(f);
    return t;
}

static int open_hw_instructions(pid_t pid, uint64_t config) {
    struct perf_event_attr attr;
    memset(&attr, 0, sizeof attr);
    attr.size = sizeof attr;
    attr.type = PERF_TYPE_HARDWARE;
    attr.config = config;
    attr.disabled = 1;
    attr.enable_on_exec = 1;
    attr.inherit = 1;
    attr.exclude_kernel = 1;
    attr.exclude_hv = 1;
    return (int)syscall(SYS_perf_event_open, &attr, pid, -1, -1, 0);
}

int main(int argc, char **argv) {
    if (argc < 3) { fprintf(stderr, "usage: measure OUT CMD [ARGS...]\n"); return 2; }
    int go[2];
    if (pipe(go)) return 2;
    struct timespec t0, t1;
    clock_gettime(CLOCK_MONOTONIC, &t0);
    pid_t pid = fork();
    if (pid == 0) {
        char c;
        close(go[1]);
        if (read(go[0], &c, 1) != 1) _exit(127);
        execvp(argv[2], argv + 2);
        perror(argv[2]);
        _exit(127);
    }
    close(go[0]);
    // On hybrid CPUs (e.g. Intel P-core + E-core), plain PERF_COUNT_HW_INSTRUCTIONS only counts on
    // one PMU (`cpu_core`), silently dropping instructions retired on `cpu_atom`. Open both hybrid
    // PMUs via extended hardware config (`(pmu_type << 32) | PERF_COUNT_HW_INSTRUCTIONS`) and sum.
    int fds[2] = {-1, -1};
    int nfds = 0;
    int core_t = read_pmu_type("/sys/devices/cpu_core/type");
    int atom_t = read_pmu_type("/sys/devices/cpu_atom/type");
    if (core_t >= 0 && atom_t >= 0) {
        int fd_c = open_hw_instructions(pid, ((uint64_t)core_t << 32) | PERF_COUNT_HW_INSTRUCTIONS);
        int fd_a = open_hw_instructions(pid, ((uint64_t)atom_t << 32) | PERF_COUNT_HW_INSTRUCTIONS);
        if (fd_c >= 0 && fd_a >= 0) {
            fds[nfds++] = fd_c;
            fds[nfds++] = fd_a;
        } else {
            if (fd_c >= 0) close(fd_c);
            if (fd_a >= 0) close(fd_a);
        }
    }
    if (nfds == 0) {
        int fd = open_hw_instructions(pid, PERF_COUNT_HW_INSTRUCTIONS);
        if (fd >= 0) fds[nfds++] = fd;
    }
    if (write(go[1], "x", 1) != 1) return 2;
    close(go[1]);
    int status;
    struct rusage ru;
    if (wait4(pid, &status, 0, &ru) < 0) return 2;
    clock_gettime(CLOCK_MONOTONIC, &t1);
    long long instructions = -1;
    if (nfds > 0) {
        uint64_t total = 0;
        int ok = 1;
        for (int i = 0; i < nfds; i++) {
            uint64_t count = 0;
            if (read(fds[i], &count, sizeof count) == sizeof count) total += count;
            else ok = 0;
            close(fds[i]);
        }
        if (ok) instructions = (long long)total;
    }
    double user = ru.ru_utime.tv_sec + ru.ru_utime.tv_usec / 1e6, sys = ru.ru_stime.tv_sec + ru.ru_stime.tv_usec / 1e6;
    double wall = (t1.tv_sec - t0.tv_sec) + (t1.tv_nsec - t0.tv_nsec) / 1e9;
    FILE *out = fopen(argv[1], "w");
    if (!out) return 2;
    fprintf(out, "{\"user\":%.6f,\"sys\":%.6f,\"wall\":%.6f,\"maxrss_kb\":%ld,\"instructions\":%lld,\"status\":%d}\n",
            user, sys, wall, ru.ru_maxrss, instructions, WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status));
    fclose(out);
    return WIFEXITED(status) ? WEXITSTATUS(status) : 1;
}
