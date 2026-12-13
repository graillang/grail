// C++ rival for drop/run.py: the same destruction-order probes, one per argument.
#include <cstdio>
#include <cstring>
#include <stdexcept>
#include <string>
#include <vector>
static std::string out;
static void say(unsigned long n) { out += std::to_string(n) + " "; }
struct G {
    unsigned long n;
    explicit G(unsigned long v) : n(v) {}
    G(G&& o) noexcept : n(o.n) { o.n = 100; }  // a moved-from G still runs its destructor
    ~G() { if (n != 100) say(n); }
};
struct P { G a; G b; };
static void two(G, G) { say(0); }

static void run(const char* c) {
    std::string k = c;
    if (k == "scope") { G a(1); G b(3); }
    else if (k == "fields") { P p{G(1), G(2)}; say(0); }
    else if (k == "params") { two(G(1), G(2)); }
    else if (k == "temps") { say(G(1).n + G(2).n); say(0); }
    else if (k == "if-temp") { if (G(1).n == 1) say(0); say(9); }
    else if (k == "vector") { std::vector<G> v; v.reserve(2); v.emplace_back(1); v.emplace_back(2); say(0); }
    else if (k == "array") { G v[2] = {G(1), G(2)}; say(0); }
    else if (k == "unwind") {
        try { G a(1); say(0); throw std::runtime_error("trap"); } catch (...) { say(7); }
    }
}

int main(int argc, char** argv) {
    if (argc > 1) run(argv[1]);
    std::printf("%s\n", out.c_str());
}
