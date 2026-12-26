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
