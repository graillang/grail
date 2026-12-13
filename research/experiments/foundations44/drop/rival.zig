// Zig rival for drop/run.py: explicit cleanup only. defer/errdefer order, and what a forgotten
// deinit costs: nothing at compile time, a leak report from the debug allocator at run time.
const std = @import("std");
var buf: [64]u8 = undefined;
var len: usize = 0;
fn say(n: u64) void {
    const s = std.fmt.bufPrint(buf[len..], "{d} ", .{n}) catch unreachable;
    len += s.len;
}
fn open_two(fail: bool) !u64 {
    say(1);
    errdefer say(10);
    say(2);
    errdefer say(20);
    defer say(3);
    if (fail) return error.Refused;
    return 0;
}
pub fn main() !void {
    var args = std.process.args();
    _ = args.next();
    const case = args.next().?;
    var gpa = std.heap.GeneralPurposeAllocator(.{}){};
    const a = gpa.allocator();
    if (std.mem.eql(u8, case, "errdefer")) {
        _ = open_two(false) catch 9;
        _ = open_two(true) catch 9;
    } else if (std.mem.eql(u8, case, "forget")) {
        const p = try a.alloc(u8, 16);
        const q = try a.alloc(u8, 16);
        a.free(q);
        _ = p; // the matching free was forgotten; nothing rejects it
    }
    const leaked = gpa.deinit() == .leak;
    std.debug.print("{s}leak={}\n", .{ buf[0..len], leaked });
}
