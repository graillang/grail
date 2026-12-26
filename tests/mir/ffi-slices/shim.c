#include <stdint.h>
typedef struct { uint64_t n; } SizeOut;
typedef struct { uint64_t value; } Commit;
int32_t toy_read(uint64_t st, const char *session, uint8_t *buf, uint64_t len, SizeOut *out) {
    if (st != 17 || *session != 'S' || out->n != 99 || len > 3) return 8;
    for (uint64_t i = 0; i < len; ++i) buf[i] += i + 1;
    out->n = len;
    return -39;
}
int32_t toy_put(uint64_t st, const char *id, const char *session, const char *turn,
                const char *name, const char *class_, const uint8_t *payload, uint64_t n,
                const uint8_t *snap, uint64_t m, Commit *out) {
    if (st != 31 || *id != 'I' || *session != 'S' || *turn != 'T' || *name != 'N' || *class_ != 'C'
        || out->value != 71 || n > 3 || m > 2) return 9;
    if (n == 3 && m == 2 && snap != payload + 1) return 10;
    uint64_t sum = n * 10000 + m * 1000;
    for (uint64_t i = 0; i < n; ++i) sum += payload[i];
    for (uint64_t i = 0; i < m; ++i) sum += snap[i];
    out->value = sum;
    return -41;
}

typedef struct { uint64_t seq; int32_t status; uint8_t duplicate; uint8_t reserved[3]; } Full;
int32_t toy_commit(uint64_t st, const char *id, const char *session, const char *turn,
                   const char *name, const char *class_, const uint8_t *payload, uint64_t n,
                   const uint8_t *snap, uint64_t m, Full *out) {
    if (st != 31 || *id != 'I' || *session != 'S' || *turn != 'T' || *name != 'N' || *class_ != 'C'
        || out->seq != 71 || out->status != 39 || n != 1 || m != 2 || *payload != 'A' || snap[1] != 'C') return 9;
    *out = (Full){1234, -67, 5, {8, 9, 10}};
    return -43;
}

uint64_t toy_split(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t e, const uint8_t *p, uint64_t n) {
    if (a != 1 || b != 2 || c != 3 || d != 4 || e != 5 || n > 2) return 1;
    return 1000 + n + (n ? p[0] : 0);
}

uint64_t toy_three(const uint8_t *a, uint64_t n, const uint8_t *b, uint64_t m, const uint8_t *c, uint64_t k) {
    return (n == 1 && m == 2 && k == 3 && a[0] == 'A' && b[1] == 'C' && c[2] == 'F') ? 123 : 1;
}

typedef struct __attribute__((packed)) { uint8_t tag; uint64_t id; } Tight;
typedef struct __attribute__((aligned(16))) { uint64_t value; uint64_t n; } Aligned;
int32_t toy_tight(Tight *out) { if (out->tag != 5 || out->id != 33) return 7; out->tag = 45; out->id *= 2; return -7; }
int32_t toy_aligned(Aligned *out) { if ((uintptr_t)out % 16 || out->value != 9 || out->n != 17) return 8; out->value *= 2; out->n *= 2; return -8; }
