#include <stdint.h>

// Opaque pointer-sized tokens. No object behind a handle may be accessed.
uintptr_t make_instance(uint64_t n) { return n; }
uintptr_t make_surface(uint64_t n) { return n; }
uintptr_t choose_surface(uintptr_t a, uintptr_t b, uint64_t n) { return n ? a : b; }
static uint64_t calls;
void shim_destroy(uintptr_t instance, uintptr_t surface, const void *allocator) {
    if (instance != UINT64_C(9223372036854776081) || allocator ||
        surface != (calls ? 0 : UINTPTR_MAX)) {
        calls = 99;
    } else {
        calls++;
    }
}
uint64_t snapshot(void) { return calls; }
