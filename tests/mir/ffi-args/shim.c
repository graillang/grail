#include <stdint.h>

typedef struct { uint64_t value; } Slot;
int32_t toy_open(const char *db, const char *search, const char *blobs, int32_t readers, Slot *out) {
    if (*db != 'A' || *search != 'B' || *blobs != 'C' || readers != -8 || out->value != 81) return 7;
    out->value += 14;
    return -39;
}
int32_t toy_write(uint64_t st, const char *id, const void *parent, const char *team,
                  const char *cwd, const char *provider, const char *model, Slot *out) {
    if (st != 98 || *id != 'I' || parent || *team != 'T' || *cwd != '/' || *provider != 'P' || *model != 'M' || out->value != 72) return 8;
    out->value += 51;
    return -72;
}

int32_t toy_seven(const char *a, const char *b, const void *p, int32_t x, uint64_t y, int32_t z, uint64_t *out) {
    if (a != b || p || x != -31 || y != 123 || z != 87) return 7;
    *out += 3;
    return -123;
}

int32_t toy_load(const void *p, const void *p2, const char *s) {
    return p && p == p2 && p == s && s[1] == 'B' && !s[3] ? -47 : 9;
}

// The SysV caller owns sign extension. Return deliberately dirty bits above %eax.
uint64_t toy_high(int32_t n) { return UINT64_C(0xa511cdef00000000) | (uint32_t)n; }

typedef struct { uint64_t a, b; } Multiple;
typedef struct { int64_t a; } Wrong;
typedef struct { uint32_t count; uint8_t kind; int16_t status; uint8_t bytes[5]; uint64_t id; } Header;
typedef struct { int32_t value; } Status;
int32_t wider(Multiple *out) {
    if (out->a != 1 || out->b != 2) return 1;
    *out = (Multiple){41, 101};
    return -11;
}
int32_t wrong(Wrong *out) {
    if (out->a != 1) return 2;
    out->a = -123;
    return -12;
}
int32_t header(Header *out) {
    if (out->count != 33 || out->kind != 7 || out->status != -9 || out->bytes[4] || out->id != 21) return 3;
    *out = (Header){4200000007U, 219, -32001, {8, 9, 10, 128, 255}, UINT64_C(0xffaa11bb22cc3399)};
    return -13;
}
int32_t status(Status *out) {
    if (out->value != -7) return 4;
    out->value = -888;
    return -14;
}

typedef struct { uint64_t a, b; } Pair;
int32_t fill(uint32_t seed, Pair *x, Pair *y) {
    if (seed != 4294967288U || x == y || x->a != 10 || x->b != 42 || y->a != 20 || y->b != 43) return 7;
    *x = (Pair){41, 87}; *y = (Pair){77, 17}; return -39;
}

typedef struct { uint64_t a; int32_t b; } Out;
int32_t unsign(uint32_t x) { return x == 4294967288U ? -17 : 1; }
int32_t stack(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t e, uint64_t f, uint32_t x, Out *out) {
    if (a != 1 || b != 2 || c != 3 || d != 4 || e != 5 || f != 6 || x != UINT32_MAX || out->a != 10 || out->b != -5) return 7;
    out->a = x; out->b = -321; return -39;
}
