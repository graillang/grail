# The standard library

The library is a set of ordinary source files under `lib/`. A program names one with `use`; the
compiler resolves the standard modules from `GRAIL_HOME/lib` (a plain build needs no `lib/*.grl`
paths on the command line), while `runtime`, `core` and `scalar` are supplied by the compiler
automatically:

```sh
grail build main.grl
```

What a module exports is exactly what it marks `pub`; everything else belongs to that file. The
modules below are the ones a first program usually reaches for.

## Strings

`strings` works on byte text, and its operations are methods on the text itself: a `string`, a
`[]u8` and a `&[u8]` view are all byte text, so `text.find(...)` reads the same whichever of them
`text` is (a value receiver is viewed for the call, so nothing is copied). The ones that build text
return an owned `string`; on a byte vector, `.to_string()` checks UTF-8 and returns
`strings::Error!string`, so handle the error (`?`, `match`, `expect`) or call `.to_text_lossy()`
when replacement is acceptable. Searching answers with an index or with `None`, and parsing answers
with `Some(value)` or `None` rather than stopping the program.

```grl
fn main() {
    text := "Grail by example".to_string();
    assert(text.starts_with("Grail"));
    assert(text.ends_with("example"));
    start := text.find(" by ").expect("the title names an author"); // Some(index); the task fails on None
    replaced := text.replace("example", "code");
    println(f"{replaced}");
    println(start.to_string()); // an integer method
    minus: i64 = -42;
    println(minus.to_string());
    match b"18446744073709551615".parse_u64() {
        Some(value) => {
            println(f"{value}");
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
`to_upper`/`to_lower` are the compiler's own methods (returning an owned `string` on `&str`/`string` or an owned `[]u8` on `&[u8]`/`[]u8`, mapping ASCII and valid 2-byte UTF-8 sequences and leaving other/ill-formed bytes unchanged), while the rest (including `&str`/`string`-only `to_ascii_upper`/`to_ascii_lower`) are `strings`. `split`, `trim`
(with `trim_start` and `trim_end`), `lines` and `split_whitespace` return views of the text rather
than copies; `split_owned` copies the pieces. `parse_f64` is correctly rounded (Eisel-Lemire with an
exact fallback, shared with `json`). `parse_u64` accepts decimal
digits only and rejects empty input, a stray character and overflow; `parse_i64` also accepts a
leading `-` and checks the signed range. `value.to_string()`, a method every integer has, is their
inverse. Building a line from parts needs no library call:
`f"{done} of {total}"` is an interpolation and returns a `string`, which is what `println` writes
with its arguments. `out.write_fmt(f"{done} of {total}")` writes the same text onto the end of a
`string` or byte vector `out` instead, with no string of its own.

## Errors

`errs::Error` has one method: `fn message(&self) -> string`. Standard library errors implement
it, so a caller can report an error without losing access to its type-specific information.
Use `$derive(Error)` on your own struct or enum. If it has a `show()` method returning a string,
that supplies the message. Otherwise the message names the type and, for an enum, the variant.

## Addresses, IPv6 and DNS

`ip` is the address module. `ip::Ipv6::parse("::ffff:192.168.0.1")` answers an `Ipv6?` from the
text `inet_pton` accepts - `::` compression, an embedded dotted quad, a `%N` zone - and
`Ipv6.format()` writes RFC 5952's canonical text: lowercase hex, no leading zeros, the longest run
of two or more zero groups as `::`, and an IPv4-mapped address as `::ffff:a.b.c.d`. `Ipv4` is the
other family, `Ip` is one address of either (`parse` picks the family by the presence of a `:`), and
`Ipv6::scope`, `Scope::name`, `is_ipv4_mapped` and `ipv4_mapped` classify and unwrap it.

`socket` is the default public TCP/UDP API for all new networking code. It supports both IPv4 and
IPv6 via `ip::Ip`, takes explicit per-call timeouts (`socket::bind`, `listener.accept(timeout_ms)`,
`stream.read(&mut buf, timeout_ms)`, `stream.write_all_timeout`), and supports graceful shutdown via
`listener.shutdown()`.

Which networking API to use: use `socket` directly for ordinary TCP/UDP clients and servers, or
`authority::Net` when you want capability-checked grants (`root.sockets().listen(port) -> authority::Error!Listener`
binds the same IPv4 listener on all interfaces as `socket::bind(0.0.0.0, port, false)` while
recording the authority grant; its `port() -> authority::Error!u64` is a different type from
`socket::Listener::port() -> u64`). `net` (`net::connect`, `net::bind`) is only the older
runtime-internal IPv4-only transport: its signatures are shorter because it omits IPv6, per-call
timeouts, and `shutdown()`, so it is not recommended for new code or servers that need timeouts or
graceful shutdown.

`stream.read(buffer: &mut [u8], timeout_ms: u64)` reads at most `buffer.len()` bytes into any mutable byte slice (`&mut [u8]`, including `&mut buf[used..]` or an auto-borrowed `&mut []u8` vector) and returns the count:
`0` means the peer closed the connection, and `TimedOut` when nothing arrived within the timeout
(data that arrived is returned). `io::Error` is `NotFound`, `PermissionDenied`,
`AlreadyExists`, `NotADirectory`, `IsADirectory`, `NotEmpty`, `InvalidUtf8(u64)`, `ShortWrite(u64)`,
`Cancelled`, `TimedOut`, or `Other(u64)` (the errno): a server retries `TimedOut`/`Cancelled` when a
shutdown flag is not set and treats `Other` as a broken connection.

`socket::bind(addr: &ip::Ip, port: u64, v6_only: bool) -> io::Error!Listener`; port 0 asks the
operating system for an unused port, and `listener.port() -> u64` reports the one it picked.
`bind`'s third argument is the dual-stack switch (`IPV6_V6ONLY`), so a listener on `::` that refuses it
accepts an IPv4 peer as `::ffff:127.0.0.1`. For an IPv4 address (`0.0.0.0`, `127.0.0.1`) the listener is
IPv4-only and the argument has no effect: pass `false`.
The TCP stream signatures are `socket::connect(addr: &ip::Ip, port: u64, timeout_ms: u64) -> io::Error!Stream`,
`listener.accept(timeout_ms: u64) -> io::Error!Stream`, `listener.shutdown() -> io::Error!()`, `stream.read(buffer: &mut [u8], timeout_ms: u64) -> io::Error!u64` (accepts any `&mut [u8]` slice such as `&mut req[used..]` or a `&mut []u8` vector via auto-borrow, matching untimed `io::Read::read`),
`stream.read_all(timeout_ms: u64) -> io::Error![]u8`, `stream.write_all(data: &[u8]) -> io::Error!bool`
(no per-call timeout — bound with an enclosing `task_scope` deadline) and
`stream.write_all_timeout(data: &[u8], timeout_ms: u64) -> io::Error!bool` (per-call total write
deadline; `timeout_ms == 0` waits indefinitely; both return `Ok(true)` when all bytes were written,
`Ok(false)` when the peer closed or reset partway through, or `Err(io::Error::Cancelled | TimedOut)`
when the deadline or enclosing scope stopped), `peer()`/`local() -> ip::Ip?`, and linear `close(self) -> io::Error!()`.
On Linux, the Grail runtime ignores `SIGPIPE` at process startup, so writing to a disconnected
peer returns `Ok(false)` (or an `io::Error` via `io::Write::write`) instead of terminating the
process with a signal.
`listener.shutdown()` calls `shutdown(SHUT_RDWR)` on the listener socket: it refuses new
connections immediately and wakes any pending `accept` call with an `io::Error` while in-flight
handler streams finish draining, without releasing the descriptor (handle its `io::Error!()`
result — e.g. `listener.shutdown().ignore()` — and still call `listener.close().ignore()` once
the acceptor exits).
The UDP side is `bound_datagram(addr: &ip::Ip, port: u64, v6_only: bool) -> io::Error!Datagram`
(`bound_port()` reports the chosen port), `datagram(family: u64) -> io::Error!Datagram`,
`Datagram::send_to(addr: &ip::Ip, port: u64, data: &[u8]) -> bool`, and
`Datagram::recv_packet(buffer: &mut []u8, timeout_ms: u64) -> io::Error!Packet?`: it writes the
received bytes into `buffer` and answers `Packet { count, from: ip::Ip, port }` or `None` on
timeout (`recv_from` answers only `count`, 0 on timeout). Passing `timeout_ms == 0` to
`connect`, `accept`, `read`, `read_all`, or `write_all_timeout` waits indefinitely (non-zero is a timeout in milliseconds).
When the time runs out, `connect`, `accept` and `read` answer `io::Error::TimedOut` (`read_all` returns
what arrived so far); a wait stopped by an enclosing task scope answers `io::Error::Cancelled` or
`io::Error::TimedOut` (whereas waking a blocking `accept(0)` via `listener.shutdown()` returns a
socket `Err(io::Error)` whose exact OS variant is platform-dependent; handle `Err(_)` and break
when shutting down). Calling `listener.shutdown()` wakes a blocking `accept(0)` without an
application-level poll loop; alternatively, a flag-only shutdown loop that does not call
`listener.shutdown()` can call `accept` with a short timeout and treat `TimedOut` as "check the
flag and try again" (see also the Concurrency chapter).
Every socket is non-blocking (`SOCK_NONBLOCK`). When an operation would block (`EAGAIN`), a green
task parks on the platform readiness reactor (`io_uring` on Linux x86-64 with automatic `epoll`
fallback elsewhere or when `GRAIL_REACTOR=epoll` / `EPERM` / `ENOSYS`, and an I/O completion port
on Windows) so other tasks on the worker pool keep running; outside a green task (such as on the
main thread before spawning tasks), the OS thread waits directly in `ppoll`/`WSAPoll` until
readiness, deadline expiry, cancellation, or error. This module calls
the C library, so a program that uses it is linked against `-lc`: it builds where the host's libc is
available, not in a static cross build.

```grl
use ip;
use socket;

fn main() {
    everything := ip::Ip::parse("::").expect("`::` is an address");
    listener := socket::bind(&everything, 0, false).expect("bind to any port"); // dual-stack: :: plus mapped IPv4
    println(f"{listener.family()}"); // 6
    println(f"{listener.port() > 0}"); // the kernel picked a port
    listener.close().expect("release the port");
    match ip::Ipv6::parse("fe80::1%2") {
        Some(link) => {
            kind := link.scope();
            println(f"{kind.name()}"); // link-local
            println(f"{link.format()}"); // fe80::1%2
        },
        None => {
            println("not an address");
        }
    }
}
```

A whole connection on a `socket::Listener` — accept, read the request, write the reply, close:

```grl
use socket;
use ip;
use io;

fn serve_one(listener: &socket::Listener) -> io::Error!() {
    mut stream := listener.accept(5000)?;
    defer stream.close().ignore(); // linear: every exit closes the stream
    mut buf := []u8[0; 4096];
    n := stream.read(&mut buf, 5000)?;
    if n == 0 {
        return Ok(());
    }
    _ := stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nok")?;
    Ok(())
}
```

`accept(timeout_ms)` returns `io::Error!Stream` (`TimedOut` when no client arrived in time);
`stream.read(&mut buf, timeout_ms) -> io::Error!u64` returns the bytes read, `0` at the peer's close;
`stream.write_all(bytes) -> io::Error!bool` returns `Ok(true)` when every byte is written, `Ok(false)` on a partial write after peer disconnect/reset (Linux ignores `SIGPIPE` at startup), or `Err(...)` if the enclosing `task_scope` was cancelled/timed out; `stream.close() -> io::Error!()`
consumes the linear handle, so a `defer stream.close().ignore();` right after `accept` closes it on
every exit path (the `?` operators included). (For the authority-granted listener see `docs/authority.md`; its
`port()` returns `authority::Error!u64`.)

A UDP exchange uses the same address type and timeouts:

```grl
use socket;
use ip;

fn main() {
    local := ip::Ip::parse("127.0.0.1").expect("loopback address");
    server := socket::bound_datagram(&local, 0, false).expect("bind a UDP socket");
    client := socket::datagram(4).expect("open a UDP socket");
    assert(client.send_to(&local, server.bound_port(), "ping".bytes()));
    mut buffer := []u8[0; 64];
    if Some(packet) := server.recv_packet(&mut buffer, 1000).expect("receive a datagram") {
        println(f"{packet.count} from {packet.from.format()}:{packet.port}");
        println(f"{buffer[0..packet.count].to_text_lossy()}");
    }
    client.close().expect("close client");
    server.close().expect("close server");
}
```

`dns` resolves a name the way the system does: it reads the `nameserver` lines of
`/etc/resolv.conf`, asks for the A records over UDP and then the AAAA ones, moves on to the next
nameserver when one times out, and repeats a truncated answer over TCP. `dns::Resolver::configured()` is that
resolver with a one-second timeout; `dns::Resolver::with_servers(servers, port, timeout_ms)` takes
explicit servers (`[]ip::Ip`), the port to query and the timeout in milliseconds, which is how a
program points at a local stub. `resolve_all` answers the addresses in the order a default `getaddrinfo`
returns them - A first, then AAAA - and `resolve4`/`resolve6` answer one family; a name that does not
exist is `dns::Error::NxDomain`, a silent server is `Error::Timeout`, and a mangled reply is
`Error::Malformed`. A numeric address answers itself without a query.

```grl
use dns;
use ip;

fn main() {
    resolver := dns::Resolver::configured();
    match resolver.resolve_all("example.com") {
        Ok(found) => {
            for addr in found {
                println(f"{addr.format()}");
            }
        },
        Err(error) => {
            println(f"{error.show()}");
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
so other tasks keep running. `time::sleep_ms(ms)` returns `()` directly (waking early if the task's
scope is cancelled); use `time::sleep_cancellable_ms(ms) -> time::WaitError!()` when you want to
branch explicitly on `WaitError::Cancelled` or `WaitError::TimedOut`.

```grl
use time;

fn main() {
    started := time::now();
    time::sleep_ms(20);
    println(f"{started.elapsed_ms() >= 15}");
    println(f"{time::unix_seconds() > 1600000000}");
}
```

`elapsed_ns` reports the same difference in nanoseconds, `nanos_from_ms` and `millis_from_nanos`
convert a duration, and `unix_seconds` is seconds since the Unix epoch from the wall clock.

## Advanced transport (`net`)

`net` is the runtime-internal/advanced IPv4-only TCP transport; new TCP/UDP code uses `socket`
above. Its calls have no timeouts, so its signatures differ from `socket`'s:
`net::connect(host_ip: string, port: u64)`, `stream.read(&mut buffer)` and `listener.accept()`.
`connect` opens a stream and `read`, `read_all`, `write_all` and `close` use it; a listener
is made with `bind` and hands out one stream per `accept`. A refused or failed connection is an
`io::Error`, so `?` propagates it and `show()` names the usual cases. Addresses are IPv4 dotted
quads: there is no name lookup.

Reads and writes wait by suspending the task, so a program can be a client and a server at once.
Port `0` asks the operating system for an unused port, which `port()` reports:

```grl
use net;

fn client(port: u64) -> u64 {
    mut stream := net::connect("127.0.0.1", port).expect("the server is listening");
    stream.write_all("hello").expect("send the greeting");
    stream.close().expect("close the connection");
    1
}

fn serve(scope: &Scope) -> u64 {
    listener := net::bind("127.0.0.1", 0).expect("bind to any port");
    port := listener.port();
    peer := scope.spawn([copy port] || client(port));
    mut stream := listener.accept().expect("a client connects");
    data := stream.read_all().expect("read the greeting");
    stream.close().expect("close the connection");
    listener.close().expect("release the port");
    assert(peer.join() == 1);
    println(data.to_text_lossy());
    0
}

fn main() {
    assert(task_scope(serve) == 0);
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
ownership rules as `socket`. The whole foreign surface is inside the module, so a program never
names a C type and never writes `unsafe` to use TLS.

```grl
use tls;

fn main() -> u64 {
    mut cfg := tls::config();
    cfg.add_alpn("h2,http/1.1");
    cfg.set_min_version(tls::VERSION_TLS12);
    match tls::client(&cfg) {
        Ok(ready) => {
            mut client := ready;
            // The address is an IP literal (IPv4 or IPv6): the runtime has no name lookup. The
            // third argument is the name the certificate must carry, and it is what SNI sends.
            mut sock := tls::dial("93.184.216.34", 443).expect("connect");
            mut s := client.connect_over(&mut sock, "example.com").expect("TLS handshake");
            println(f"{s.version()}"); // TLSv1.3
            println(f"{s.alpn()}"); // h2
            mut request: string = "GET / HTTP/1.0\r\nHost: example.com\r\n\r\n";
            s.write_all(request).expect("send the request");
            body := s.read_all().expect("read the response");
            println(f"{body.len() > 0}");
            s.close().expect("close the connection");
            sock.close().expect("close the socket");
        },
        Err(error) => {
            println(f"{error.show()}");
        }
    }
    0
}
```

Peer verification is not optional and has no switch: `tls::client` loads a trust store and **refuses
to build a context whose store is empty** (`Error::NoTrustStore`) rather than one that verifies
nothing, and the name or address passed to `connect_over` is always checked against the certificate.
A private CA is trusted by naming it: `cfg.set_ca_file("ca.pem")`.

`Error` keeps four classes apart because callers act on them differently. `Verify` is a security
result - the chain or the name was rejected - and is never retried. `Protocol` is a conversation
that cannot continue. `Io` is the transport. `Closed` means the stream was already closed, or the
peer's connection ended without a `close_notify`: `read` returns `0` **only** for a clean
`close_notify`, so a truncated response cannot pass for an ordinary end of stream.

One `TlsClient` holds one TLS context, and that is where the library's session cache lives: create
one per process (per policy) and connections through it can resume, while a client per connection
resumes nothing. A `TlsStream<t, T: io::Read + io::Write>` is generic over the byte transport it
borrows: `tls::dial` opens the TCP socket `connect_over` wraps, or an in-memory `io::Read`/`io::Write`
pair carries the same handshake in a test. The stream is linear: `close` sends `close_notify` and
releases the TLS session, and the caller closes its socket afterwards, so the descriptor cannot be
closed twice. `shutdown` sends `close_notify` and leaves the transport open for reading.

A TLS stream suspends its task exactly like `socket::Stream`: the transport is never handed to the C
library, which drives a memory BIO on Linux while the module reads and writes the transport through
`io::Read`/`io::Write` (a socket waits with the runtime's own reactor). The negotiated version, the
ALPN protocol and the peer's certificate subject are available as `version()`, `alpn()` and
`peer_subject()`.
## Files

`fs` answers a value or an `fs::Error` (`err.path: []u8`, `err.kind: io::Error`), and `err.show()` names the path it happened on (valid UTF-8 verbatim, empty paths as `""`, and non-UTF-8 Unix bytes escaped losslessly as `\xHH`) — `fs::read(path: &[u8]) -> fs::Error![]u8`
reads raw bytes, `fs::read_text(path: &[u8]) -> fs::Error!string` validates UTF-8, and `fs::write` / `fs::write_atomic` write bytes: a program says
`cannot read tree/one.txt: not found` because the failure carries both halves. Nothing in the module
stops the program; `expect(reason)` is there when a caller decides a failure cannot be handled.

```grl
use fs;

fn main() {
    fs::create_dir_all("out/reports").expect("create out/reports");
    fs::write_atomic("out/reports/today.txt", "42 sales").expect("write the report");
    text := fs::read_text("out/reports/today.txt").expect("read the report back"); // UTF-8 is checked
    md := fs::metadata("out/reports/today.txt").expect("the report exists");
    println(f"{text}");
    println(f"{md.size()}");
    println(f"{md.modified.unix_seconds() > 0}");
    for entry in fs::walk("out", fs::WalkOptions::new()).expect("list out") {
        println(f"{entry.path().to_text_lossy()}");
    }
    fs::remove_dir_all("out").expect("remove out");
}
```

`write_atomic` writes beside the destination, syncs the data to disk, renames over the destination
and syncs the directory where supported. A reader sees the old file or the new one, never a
half-written file. An error **does not mean the old file is still there**. If the last sync fails,
the rename has already happened but might not survive a crash. Before retrying an update such
as appending a record, check which version is present. Reading it back checks visibility, not
durability.

`walk` is depth first with each directory's entries in byte
order; a symbolic link is an entry of its own and is not followed unless
`fs::WalkOptions::new().follow_links(true)` says so, and a directory that repeats one already on the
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
(E6202) rather than a leaked descriptor. OS read and write failures (such as reading a directory or writing to a read-only descriptor or full disk) return their `io::Error` rather than looking like empty EOF or `ShortWrite`; `ShortWrite` is reserved for a partial write without an OS error.

## Environment and command-line arguments

`use env;` exposes the process's full argument vector and environment variables: `env::args() -> []string`
returns `argv` decoded lossily as UTF-8 (`args[0]` is the executable path and CLI arguments start at
`args[1]`; non-UTF-8 Unix bytes become `U+FFFD` and `.bytes()` cannot recover them),
`env::args_bytes() -> [][]u8` and `env::arg_bytes(index: u64) -> ([]u8)?` return the raw byte-exact
OS arguments for arbitrary Unix paths, and `env::var(name: &str) -> string?` reads one environment
variable (`None` when unset). `print` and
`println` write directly to stdout via unbuffered `write(2)` (no explicit flush needed); for stderr
output, take `root: authority::Root` as `main`'s parameter (startup supplies the only `Root`) and
write with `root.stderr().write(...)`, which returns `authority::Error!()`, so propagate it from
`fn main(root: authority::Root) -> !()` or handle it with `expect`/`ignore`. Alternatively,
`fn main() -> !()` may return or propagate an error, which prints it to stderr and exits non-zero.
`main` may return only `()`, `u64` or `!()`; a typed `E!()` return such as
`fn main() -> fs::Error!()` is rejected.

## Processes

A child is started from an argument vector, never from a shell, and how it ended is a value:

```grl
use process;

fn main() {
    mut argv := [][]u8();
    argv.push("/bin/sh".bytes().to_vec());
    argv.push("-c".bytes().to_vec());
    argv.push("echo out; echo err 1>&2; exit 3".bytes().to_vec());
    captured := process::run(&argv).expect("start the command"); // stdout and stderr, separately, capped
    println(f"{captured.code()}"); // 3
    println(f"{captured.out().to_text_lossy()}"); // out
    println(f"{captured.err().to_text_lossy()}"); // err
    mut victim := [][]u8();
    victim.push("/bin/sh".bytes().to_vec());
    victim.push("-c".bytes().to_vec());
    victim.push("kill -9 $$".bytes().to_vec());
    killed := process::run(&victim).expect("start the command");
    println(f"{killed.show_status()}"); // killed by signal 9 (SIGKILL)
}
```

`Status` is `Exited(code)` or `Signaled(signal)`, so a signal is not reported as 128 plus its number
and cannot be confused with an exit code; `signal_name` spells the usual ones. `run` reads both pipes
a step at a time (so a child that fills one while writing nothing to the other still finishes) and
is meant to keep at most one mebibyte of each, with `is_truncated` saying when a stream reached that
limit. In this build, however, a child that writes more than the pipe buffer (about 64 KiB on Linux)
fails: its writes to the non-blocking pipe return `EAGAIN` (`head: error writing 'standard output':
Resource temporarily unavailable`), the child exits non-zero, and `run` returns only the bytes read
before it stopped (65536 of a 2 MB child in a test) with `is_truncated` still false. Larger output
is therefore not captured reliably until that runtime bug is fixed. `spawn`/`spawn_with` start a
child without capturing and `Child::wait` reaps it. A `Child` is linear: `wait` consumes it, so a child cannot be waited for
twice, and one that is never waited for (a zombie) is a compile error (E6202).

The environment a child starts with is a value too: `process::environment()` captures what this
process inherits, `set`/`remove`/`get` change the copy (case-insensitively on Windows, as that
platform's own environment is), and `run_in`/`spawn_with` hand it to the child. Changing the copy does
not change the running image's environment. A program that cannot be executed at all is the child's
own failure - it exits 127 - while `spawn` answers an error only when no child could be created.

## Time zones

`tz` reads the system's tzdata. A `TimeZone` is a value loaded from a TZif file, and every question
about it is answered from that file: `offset_at`, `abbreviation_at`, `is_dst_at` and `to_local` take
an instant, and `resolve_local` goes the other way.

```grl
use tz;
use time;

fn main() {
    zone := tz::available("Europe/Berlin").expect("tzdata is installed"); // fails the task without tzdata
    println(f"{zone.offset_at(1767222000)}"); // 3600, CET
    println(f"{zone.abbreviation_at(1780000000).to_text_lossy()}"); // CEST
    println(f"{zone.to_local(1780000000).show()}"); // the wall clock there
    twice := tz::local(2026, 10, 25, 2, 30, 0); // the hour that happens twice
    match zone.resolve_local(&twice) {
        .Ambiguous(pair) => {
            println(f"{pair.earlier()}");
            println(f"{pair.later()}");
        },
        .Unique(instant) => {
            println(f"{instant}");
        },
        .Skipped(gap) => {
            println(f"{gap.seconds()}");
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

`string` is the one owned text type and `&str` its borrowed view: the language checks UTF-8 at
every boundary, so text values never need a second validated wrapper type. `utf8` keeps the checked
gates from arbitrary bytes: `utf8::from_bytes` returns an owned `string` or `utf8::Error` whose
`show()` names the offset (for example `not valid UTF-8 at byte 1`), and `strings::validate` returns
a borrowed `&str` or `strings::Utf8Error` whose public fields `valid_up_to` and `error_len` give the
first ill-formed byte offset and the length of the ill-formed subpart (0 when the input ends inside
a sequence); its derived `message()` names only `Utf8Error`, so read the fields. The character-level
helpers refuse instead of trapping or substituting: `utf8::slice_chars(text, lo, hi)` copies the
characters at byte offsets `lo..hi`, both of which must be character boundaries (otherwise
`Error::NotCharBoundary` names the offending offset), and `utf8::to_upper`/`to_lower` map ASCII
exactly and refuse code points outside ASCII.

```grl
use utf8;

fn main() {
    text := utf8::from_bytes("caf\u{e9} \u{4e16}\u{754c}").expect("valid UTF-8"); // or the offset that refused
    println(f"{text.char_count()}");
    left := utf8::slice_chars(&text, 0, 5).expect("four characters"); // "café": byte offsets, both boundaries
    println(f"{left + text}");
    println(f"{text.bytes().len()}"); // the bytes, without a copy
    for c in text.chars() {
        println(f"{c}"); // every sequence decodes: no U+FFFD
    }
}
```
