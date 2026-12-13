#include "contracts.h"
static int log_value;
static int (*cb)(int);
int sum(const unsigned char *p, unsigned long n) {
    if (n == 0) return -7;
    int v = 0;
    for (unsigned long i = 0; i < n; ++i) v += p[i];
    return v;
}
int scrub(unsigned char *p, unsigned long n) { int x = sum(p, n); p[0] = 0; return x; }
int fill(unsigned char *p, unsigned long n) { for (unsigned long i = 0; i < n; ++i) p[i] = 4; return 0; }
int length(const char *s) { int n = 0; while (*s++) ++n; return n; }
void *create(void) { return &log_value; }
void destroy(void *p) { if (p == &log_value) log_value = log_value * 10 + 3; }
void *listen_cb(int (*f)(int)) { cb = f; return &cb; }
void stop_cb(void *p) { if (p == &cb) log_value = log_value * 10 + 1; }
void drain_cb(void *p) { if (p == &cb) log_value = log_value * 10 + cb(1); cb = 0; }
int events(void) { return log_value; }
