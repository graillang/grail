# The standard library

The library is a set of ordinary source files under `lib/`. A program names one with `use` and the
file goes on the build command line like any other module, so nothing is loaded implicitly:

```sh
grail build program.s main.grl lib/strings.grl lib/core.grl compiler/runtime.grl compiler/os-linux.grl
```

What a module exports is exactly what it marks `pub`; everything else belongs to that file. The
three modules below are the ones a first program usually reaches for.

## Strings

`strings` works on byte text, and its operations are methods on the text itself: a `string`, a
`u8[]` and a `&[u8]` view are all byte text, so `text.find(...)` reads the same whichever of them
`text` is (a value receiver is viewed for the call, so nothing is copied). The ones that build text
return an owned `u8[]` that `.text()` turns back into a `string`. Searching answers with an index or
with `None`, and parsing answers with `Some(value)` or `None` rather than stopping the program.

```grl
use strings;

fn main() {
    text := "Grail by example".text();
    assert(text.starts_with("Grail"));
    assert(text.ends_with("example"));
    start := text.find(" by ").expect("the title names an author"); // Some(index); the task fails on None
    replaced := text.replace("example", "code");
    println(replaced);
    println(start.to_string()); // an integer method
    minus: i64 = -42;
    println(minus.to_string());
    match b"18446744073709551615".parse_u64() {
        Some(value) => {
            println(value);
        },
        None => {
            println("not a number");
        }
    }
}
```

`find` returns the byte index of the first occurrence, `contains` is its boolean form, and
`starts_with`, `ends_with`, `replace`, `split`, `trim`, `join`, `to_upper`, `to_lower`, `repeat`
and `chars` cover the everyday cases - `chars`, `replace`, `repeat`, `starts_with`, `ends_with` and
`to_upper`/`to_lower` are the compiler's own methods on text, the rest are `strings`. `split`, `trim`
(with `trim_start` and `trim_end`), `lines` and `split_whitespace` return views of the text rather
than copies; `split_owned` copies the pieces. `parse_f64` is correctly rounded (Eisel-Lemire with an
exact fallback, shared with `json`). `parse_u64` accepts decimal
digits only and rejects empty input, a stray character and overflow; `parse_i64` also accepts a
leading `-` and checks the signed range. `value.to_string()`, a method every integer has, is their
inverse. Building a line from parts needs no library call:
`format("{} of {}", done, total)` is a builtin and returns a `string`, which is what `println` uses. `out.write_fmt("{} of {}", done, total)` writes the same text onto the end of a
`string` or byte vector `out` instead, with no string of its own.

## Errors

`errs` is the standard error layer: `errs::Report` owns a root message, the context frames each layer
added, a typed `io::Error` origin and - when the caller asks - the stack where it was created.
`errs::report(text)` is the error path that allocates one value, `errs::traced(text)` the one that
also captures a backtrace, and `errs::from_os(error, what)` the explicit conversion from a
standard-library failure (there is no implicit `From`). `r.context(text)` consumes the report and
returns it with one more frame, `show()` is the deterministic one-line chain (`outer: inner: cause`),
`to_stderr()` prints that line and the captured stack, and `depth()`, `frame(i)`, `cause()` and
`origin()` walk it. `errs::Error` is the interface behind it - one `message` method - for code that
reports an error it did not create.

An error reported from a returned value is a value, not a panic: nothing unwinds, and the report
carries where it came from instead of stopping the program.

## Addresses, IPv6 and DNS

`ip` is the address module. `ip::Ipv6::parse("::ffff:192.168.0.1")` answers an `Ipv6?` from the
text `inet_pton` accepts - `::` compression, an embedded dotted quad, a `%N` zone - and
`ip::format_ipv6` writes RFC 5952's canonical text: lowercase hex, no leading zeros, the longest run
of two or more zero groups as `::`, and an IPv4-mapped address as `::ffff:a.b.c.d`. `Ipv4` is the
other family, `Ip` is one address of either (`parse` picks the family by the presence of a `:`), and
`Ipv6::scope`, `Scope::name`, `is_ipv4_mapped` and `ipv4_mapped` classify and unwrap it.

`socket` is TCP and UDP over both families, which is what `net` cannot do: it takes an `ip::Ip`, and
`bind`'s third argument is the dual-stack switch (`IPV6_V6ONLY`), so a listener on `::` that refuses
it accepts an IPv4 peer as `::ffff:127.0.0.1`. `accept`, `connect`, `read`, `read_all`, `write_all`,
`peer` and `local` are the stream side; `bound_datagram`, `send_to` and `recv_packet` (a datagram and
its sender) are the UDP side. Every socket is non-blocking and every wait is a poll in one-millisecond
slices, so a waiting task suspends and the other tasks on the worker keep running. This module calls
the C library, so a program that uses it is linked against `-lc`: it builds where the host's libc is
available, not in a static cross build.

```grl
use ip;
use socket;

fn main() {
    everything := ip::Ip::parse("::").expect("`::` is an address");
    listener := socket::bind(&everything, 0, false).expect("bind to any port"); // dual-stack: :: plus mapped IPv4
    println(listener.family()); // 6
    println(listener.port() > 0); // the kernel picked a port
    listener.close().expect("release the port");
    match ip::Ipv6::parse("fe80::1%2") {
        Some(link) => {
            kind := link.scope();
            println(kind.name()); // link-local
            println(link.format()); // fe80::1%2
        },
        None => {
            println("not an address");
        }
    }
}
```

`dns` resolves a name the way the system does: it reads the `nameserver` lines of
`/etc/resolv.conf`, asks for the A records over UDP and then the AAAA ones, moves on to the next
nameserver when one times out, and repeats a truncated answer over TCP. `dns::Resolver::configured()` is that
resolver with a one-second timeout; `dns::with_servers` takes explicit ones, which is how a program
points at a local stub. `resolve_all` answers the addresses in the order a default `getaddrinfo`
returns them - A first, then AAAA - and `resolve4`/`resolve6` answer one family; a name that does not
exist is `dns::Error::NxDomain`, a silent server is `Error::Timeout`, and a mangled reply is
`Error::Malformed`. A numeric address answers itself without a query.

```grl
use dns;
use ip;

fn main() {
    resolver := dns::Resolver::configured();
    match resolver.resolve_all("example.com") {
        found: ip::Ip[] => {
            for addr in found {
                println(addr.format());
            }
        },
        error: dns::Error => {
            println(error.show());
        }
    }
}
```

The wire format is public too: `encode_query` builds a question and `parse_response` reads a header,
the questions and the answer records, following compression pointers only backwards and only a
bounded number of times, so a hostile message is `Error::Malformed` rather than a loop.

## Time

`time::now()` reads the monotonic clock. Only differences of an `Instant` mean anything; the wall
clock is a separate call, for a stamp or a date. Both clocks read in milliseconds, so elapsed time
is exact to one millisecond, and `sleep_ms` suspends the calling task rather than a worker thread,
so other tasks keep running. It answers `time::WaitError` (`Cancelled`, `TimedOut`) when the task's
scope is cancelled or past its deadline, and that result must be handled.

```grl
use time;

fn main() {
    started := time::now();
    time::sleep_ms(20).expect("the main thread is never cancelled");
    println(started.elapsed_ms() >= 15);
    println(time::unix_seconds() > 1600000000);
}
```

`elapsed_ns` reports the same difference in nanoseconds, `nanos_from_ms` and `millis_from_nanos`
convert a duration, and `unix_seconds` is seconds since the Unix epoch from the wall clock.

## Networking

`net` is TCP over the runtime's socket layer. `connect` opens a stream and `read`, `read_all`,
`write_all` and `close` use it; a listener is made with `bind` and hands out one stream per
`accept`. A refused or failed connection is an `io::Error`, so `?` propagates it and `show()` names
the usual cases. Addresses are IPv4 dotted quads: there is no name lookup.

Reads and writes wait by suspending the task, so a program can be a client and a server at once.
Port `0` asks the operating system for an unused port, which `port()` reports:

```grl
use net;
use io;

fn client(port: u64, unused: u64) -> u64 {
    mut stream := net::connect("127.0.0.1", port).expect("the server is listening");
    stream.write_all("hello").expect("send the greeting");
    stream.close().expect("close the connection");
    1
}

fn serve<s>(scope: &s Scope<u64>, unused: u64) -> u64 {
    listener := net::bind("127.0.0.1", 0).expect("bind to any port");
    peer := scope.spawn(listener.port(), client);
    mut stream := listener.accept().expect("a client connects");
    data := stream.read_all().expect("read the greeting");
    stream.close().expect("close the connection");
    listener.close().expect("release the port");
    assert(peer.join() == 1);
    println(data.text());
    0
}

fn main() {
    assert(task_scope(2, serve) == 0);
}
```

Reading a connection the peer closed is not an error: `read` returns 0 bytes and `read_all` returns
what arrived. `read` fills a caller's buffer (`read(&mut stream, &mut buffer)`) and reports how many
bytes it read; `write_all` writes the whole view and returns false only if the connection failed
partway. A stream and a listener each own one descriptor and are linear: `close(self)` releases it
and reports the outcome, so it happens exactly once, and a stream or listener left unclosed is a
compile error (E6202) rather than a leaked descriptor. The same holds for `socket`'s `Stream`,
`Listener` and `Datagram`. The runtime's listener covers every local interface for its port
and a bind the operating system refuses stops the program; `bind` validates the address text and the
port instead.

## TLS over the system stack

`tls` puts a client TLS connection over the operating system's own implementation - OpenSSL or
LibreSSL on Linux; a macOS or Windows build of a program that uses it is refused with a message - behind the same
ownership rules as `net`. The whole foreign surface is inside the module, so a program never names a
C type and never writes `unsafe` to use TLS.

```grl
use tls;

fn main() -> u64 {
    mut cfg := tls::config();
    cfg.add_alpn("h2,http/1.1");
    cfg.set_min_version(tls::VERSION_TLS12);
    match tls::client(&cfg) {
        ready: tls::TlsClient => {
            mut client := ready;
            // The address is a dotted quad: the runtime has no name lookup. The third argument is
            // the name the certificate must carry, and it is what SNI sends.
            mut s := client.connect("93.184.216.34", 443, "example.com").expect("TLS handshake");
            println(s.version()); // TLSv1.3
            println(s.alpn()); // h2
            mut request: string = "GET / HTTP/1.0\r\nHost: example.com\r\n\r\n";
            s.write_all(request).expect("send the request");
            body := s.read_all().expect("read the response");
            println(body.len() > 0);
            s.close().expect("close the connection");
        },
        error: tls::Error => {
            println(error.show());
        }
    }
    0
}
```

Peer verification is not optional and has no switch: `tls::client` loads a trust store and **refuses
to build a context whose store is empty** (`Error::NoTrustStore`) rather than one that verifies
nothing, and the name or address passed to `connect` is always checked against the certificate. A
private CA is trusted by naming it: `cfg.set_ca_file("ca.pem")`.

`Error` keeps four classes apart because callers act on them differently. `Verify` is a security
result - the chain or the name was rejected - and is never retried. `Protocol` is a conversation
that cannot continue. `Io` is the transport. `Closed` means the stream was already closed, or the
peer's connection ended without a `close_notify`: `read` returns `0` **only** for a clean
`close_notify`, so a truncated response cannot pass for an ordinary end of stream.

One `TlsClient` holds one TLS context, and that is where the library's session cache lives: create
one per process (per policy) and connections through it can resume, while a client per connection
resumes nothing. A `TlsStream` owns the socket it was given - `connect_over` consumes a
`net::TcpStream`, so the same descriptor cannot be closed twice - and is linear itself: `close` sends
`close_notify`, releases both and reports the socket's close. `shutdown` sends `close_notify` and leaves the socket open for reading.

A TLS stream suspends its task exactly like `net::TcpStream`: the socket is never handed to the C
library, which drives a memory BIO on Linux while the module waits with the runtime's own
`host::read_fd`/`host::write_fd`. The negotiated version, the ALPN protocol and the peer's
certificate subject are available as `version()`, `alpn()` and `peer_subject()`.
## Files

`fs` answers a value or an `fs::Error`, and the error names the path it happened on: a program says
`cannot read tree/one.txt: not found` because the failure carries both halves. Nothing in the module
stops the program; `expect(reason)` is there when a caller decides a failure cannot be handled.

```grl
use fs;

fn main() {
    fs::create_dir_all("out/reports").expect("create out/reports");
    fs::write_atomic("out/reports/today.txt", "42 sales").expect("write the report");
    text := fs::read_text("out/reports/today.txt").expect("read the report back"); // UTF-8 is checked
    md := fs::metadata("out/reports/today.txt").expect("the report exists");
    println(text);
    println(md.size());
    println(md.modified.unix_seconds() > 0);
    for entry in fs::walk("out", fs::walk_options()).expect("list out") {
        println(entry.path());
    }
    fs::remove_dir_all("out").expect("remove out");
}
```

`write_atomic` writes beside the destination, syncs the data to disk, renames over the destination
and syncs the directory, so a reader sees the old file or the new one and never a half-written one -
even after a crash. `walk` is depth first with each directory's entries in byte
order; a symbolic link is an entry of its own and is not followed unless
`fs::walk_options().follow_links(true)` says so, and a directory that repeats one already on the
path is not entered, so a link back to its own directory cannot run away. `metadata` reports the type,
the size, the permission bits, the owner and the times as `time::Timestamp` values; `symlink_metadata`
reports the link itself instead of what it points at.

`Path` keeps a path as bytes and its operations are lexical - `normalize`, `parent`, `file_name`,
`extension`, `join` - so they answer without the file system, and `canonicalize` makes a path absolute
and normal without requiring anything to exist. Two writers' rules are stated where they matter:
`rename` replaces a destination file atomically and refuses a non-empty destination directory (the
operating system's rule), and `copy` creates or truncates its destination and copies a regular file
only. A `File` handle is linear: `close(self)` consumes it and reports the platform's verdict, a second
close is a use of a moved value, and a `File` left open at the end of its scope is a compile error
(E6202) rather than a leaked descriptor. A short write is `ShortWrite`.

## Processes

A child is started from an argument vector, never from a shell, and how it ended is a value:

```grl
use process;

fn main() {
    mut argv := u8[][];
    argv.push("/bin/sh".copy());
    argv.push("-c".copy());
    argv.push("echo out; echo err 1>&2; exit 3".copy());
    captured := process::run(&argv).expect("start the command"); // stdout and stderr, separately, capped
    println(captured.code()); // 3
    println(captured.out()); // out
    println(captured.err()); // err
    mut victim := u8[][];
    victim.push("/bin/sh".copy());
    victim.push("-c".copy());
    victim.push("kill -9 $$".copy());
    killed := process::run(&victim).expect("start the command");
    println(killed.show_status()); // killed by signal 9 (SIGKILL)
}
```

`Status` is `Exited(code)` or `Signaled(signal)`, so a signal is not reported as 128 plus its number
and cannot be confused with an exit code; `signal_name` spells the usual ones. `run` reads both pipes
a step at a time, so a child that fills one while writing nothing to the other still finishes, and it
keeps at most one mebibyte of each - `is_truncated` says when a stream was cut off, and a truncated
child sees its reader go away. `spawn`/`spawn_with` start a child without capturing and
`Child::wait` reaps it. A `Child` is linear: `wait` consumes it, so a child cannot be waited for
twice, and one that is never waited for (a zombie) is a compile error (E6202).

The environment a child starts with is a value too: `process::environment()` captures what this
process inherits, `set`/`remove`/`get` change the copy (case-insensitively on Windows, as that
platform's own environment is), and `run_in`/`spawn_with` hand it to the child. Changing the copy does
not change the running image's environment. A program that cannot be executed at all is the child's
own failure - it exits 127 - while `spawn` answers an error only when no child could be created.

## Time zones

`tz` reads the system's tzdata. A `TimeZone` is a value loaded from a TZif file, and every question
about it is answered from that file: `offset_at`, `abbreviation_at`, `is_dst_at` and `to_local` take
an instant, and `from_local` goes the other way.

```grl
use tz;
use time;

fn main() {
    zone := tz::available("Europe/Berlin").expect("tzdata is installed"); // fails the task without tzdata
    println(zone.offset_at(1767222000)); // 3600, CET
    println(zone.abbreviation_at(1780000000)); // CEST
    println(zone.to_local(1780000000).show()); // the wall clock there
    twice := tz::local(2026, 10, 25, 2, 30, 0); // the hour that happens twice
    match zone.from_local(&twice) {
        Ambiguous(pair) => {
            println(pair.earlier());
            println(pair.later());
        },
        Unique(instant) => {
            println(instant);
        },
        Skipped(gap) => {
            println(gap.seconds());
        }
    }
}
```

A wall-clock reading is not always one instant, and the module reports which case it is instead of
picking: `Unique`, `Ambiguous` (both instants, an hour or half an hour apart) or `Skipped` (the gap a
spring-forward leaves, with the transition's instant and the jump's size). `load` reads `$TZDIR` or
`/usr/share/zoneinfo` and refuses a name that is not a relative path of ordinary components, so a zone
name cannot name a file outside the zone directory. Leap seconds are ignored deliberately: a
`time::Timestamp` is the POSIX second count Unix time uses, and a leap-second table would make the two
disagree.

## Validated text

`utf8::Utf8String` is text whose bytes are known to be valid UTF-8, and the byte-slice `string` is
still what the language, the runtime and every allocation-free interface speak. The two are not
rivals: a `Utf8String` is a *promise about* bytes, made once at construction, and `as_bytes` hands
those bytes back as a view with no copy in between.

```grl
use utf8;

fn main() {
    text := utf8::Utf8String::from_bytes("caf\\u{e9} \\u{4e16}\\u{754c}").expect("valid UTF-8"); // or the offset that refused
    println(text.char_count());
    left := text.slice_chars(0, 4).expect("four characters"); // character boundaries, checked
    println(left.concat(&text).show());
    println(text.as_bytes().len()); // the bytes, without a copy
    for c in text.chars() {
        println(c); // every sequence decodes: no U+FFFD
    }
}
```
