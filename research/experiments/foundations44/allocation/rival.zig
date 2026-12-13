// The workload.grl kernel in Zig 0.14: one `parse` taking an Allocator, run on the general
// allocator (smp_allocator, freed per request), an ArenaAllocator reset per request, and a
// FixedBufferAllocator (a 4 KiB budget; exhausting it is error.OutOfMemory, counted, not a crash).
const std = @import("std");

const Param = struct { key: []u8, value: []u8 };
const Req = struct { method: []u8, segs: std.ArrayList([]u8), params: std.ArrayList(Param) };

fn parse(a: std.mem.Allocator, line: []const u8) !Req {
    const n = line.len;
    var i: usize = 0;
    while (line[i] != ' ') i += 1;
    var r = Req{ .method = try a.dupe(u8, line[0..i]), .segs = std.ArrayList([]u8).init(a), .params = std.ArrayList(Param).init(a) };
    i += 2;
    var s = i;
    while (line[i] != ' ') : (i += 1) {
        if (line[i] == '/') {
            try r.segs.append(try a.dupe(u8, line[s..i]));
            s = i + 1;
        }
    }
    try r.segs.append(try a.dupe(u8, line[s..i]));
    i += 1;
    s = i;
    var eq = i;
    while (i < n) : (i += 1) {
        const c = line[i];
        if (c == '=' or c == ':') {
            eq = i;
        } else if (c == '&' or c == ';' or c == ' ') {
            try r.params.append(.{ .key = try a.dupe(u8, line[s..eq]), .value = try a.dupe(u8, line[eq + 1 .. i]) });
            s = i + 1;
        }
    }
    try r.params.append(.{ .key = try a.dupe(u8, line[s..eq]), .value = try a.dupe(u8, line[eq + 1 .. n]) });
    return r;
}

fn deinit(a: std.mem.Allocator, r: *Req) void {
    a.free(r.method);
    for (r.segs.items) |x| a.free(x);
    for (r.params.items) |p| {
        a.free(p.key);
        a.free(p.value);
    }
    r.segs.deinit();
    r.params.deinit();
}

fn digest(r: *const Req) usize {
    var t = r.method.len;
    for (r.segs.items, 0..) |x, k| t += x.len * (k + 1);
    for (r.params.items) |p| t += p.key.len * 3 + p.value.len + p.value[0];
    return t;
}

const Node = struct { left: ?*Node, right: ?*Node };
fn make(a: std.mem.Allocator, d: usize) !?*Node {
    if (d == 0) return null;
    const n = try a.create(Node);
    n.* = .{ .left = try make(a, d - 1), .right = try make(a, d - 1) };
    return n;
}
fn count(t: ?*Node) usize {
    const n = t orelse return 1;
    return 1 + count(n.left) + count(n.right);
}
fn destroy(a: std.mem.Allocator, t: ?*Node) void {
    const n = t orelse return;
    destroy(a, n.left);
    destroy(a, n.right);
    a.destroy(n);
}

pub fn main() !void {
    const gpa = std.heap.smp_allocator;
    const args = try std.process.argsAlloc(gpa);
    defer std.process.argsFree(gpa, args);
    const mode = args[1];
    const n = try std.fmt.parseInt(usize, args[2], 10);
    var lines: [1024][]u8 = undefined;
    for (&lines, 0..) |*l, i| {
        const u = (i * 7919) % 100000;
        l.* = try std.fmt.allocPrint(gpa, "GET /api/v{}/users/{}/orders/{} limit={}&sort=asc&page={}&fields=id,name,total host:example.com;accept:application/json;user-agent:grail-bench/{};x-request-id:{}", .{ i % 3 + 1, u, (i * 31) % 977, i % 50 + 1, i % 7, u, i * 104729 });
    }
    var total: usize = 0;
    var failed: usize = 0;
    var timer = try std.time.Timer.start();
    if (std.mem.eql(u8, mode, "general")) {
        for (0..n) |i| {
            var r = try parse(gpa, lines[i % 1024]);
            total += digest(&r);
            deinit(gpa, &r);
        }
    } else if (std.mem.eql(u8, mode, "arena")) {
        var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
        defer arena.deinit();
        for (0..n) |i| {
            const r = try parse(arena.allocator(), lines[i % 1024]);
            total += digest(&r);
            _ = arena.reset(.retain_capacity);
        }
    } else if (std.mem.eql(u8, mode, "budget")) {
        var buf: [4096]u8 = undefined;
        var fba = std.heap.FixedBufferAllocator.init(&buf);
        for (0..n) |i| {
            if (parse(fba.allocator(), lines[i % 1024])) |r| {
                total += digest(&r);
            } else |_| failed += 1;
            fba.reset();
        }
    } else if (std.mem.eql(u8, mode, "tree")) {
        for (0..n) |i| {
            const t = try make(gpa, 7 + i % 2);
            total += count(t);
            destroy(gpa, t);
        }
    } else if (std.mem.eql(u8, mode, "tree-arena")) {
        var arena = std.heap.ArenaAllocator.init(std.heap.page_allocator);
        defer arena.deinit();
        for (0..n) |i| {
            total += count(try make(arena.allocator(), 7 + i % 2));
            _ = arena.reset(.retain_capacity);
        }
    } else return error.UnknownMode;
    const ns = timer.read();
    try std.io.getStdOut().writer().print("{s} {} {} {}\n", .{ mode, total, ns, failed });
}
