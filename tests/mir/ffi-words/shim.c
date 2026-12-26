#include <stdint.h>

uint64_t ff_zero(void) { return 41; }
uint64_t ff_pair(uint64_t a, uint64_t b) { return a*7 + b; }
int64_t ff_sign(int64_t a) { return -a; }
uint64_t ff_last(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t e, uint64_t f) {
    return a + 2*b + 3*c + 4*d + 5*e + 6*f;
}
void ff_void(uint64_t a) { (void)a; }
uint64_t ff_bare(uint64_t a) { return a + 1; }
uint64_t ff_block(uint64_t a) { return a + 2; }
int8_t ff_narrow(int8_t a) { return (int8_t)(a - 1); }
double ff_float(double f, uint64_t x) { return f + 2*x; }
uint64_t ff_stack(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t e, uint64_t f, uint64_t g) {
    return a + b + c + d + e + f + g;
}
uint64_t ff_var(uint64_t x, ...) { return x; }

// Finite local arithmetic, no sleeps or I/O. Keep the CPU busy beyond the retake threshold.
uint64_t ff_long(uint64_t a, uint64_t b) {
    volatile uint64_t x = a;
    if (a == 5) {
        for (uint64_t i = 0; i < 100000000; ++i) x = x*3 + 1;
    }
    return ff_pair(x, b);
}
