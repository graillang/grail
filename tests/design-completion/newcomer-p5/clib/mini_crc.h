#ifndef MINI_CRC_H
#define MINI_CRC_H

#include <stddef.h>
#include <stdint.h>

typedef struct MiniStats {
    uint64_t bytes;
    uint64_t byte_sum;
    uint32_t crc32;
    uint8_t min_byte;
    uint8_t max_byte;
    uint16_t pad;
} MiniStats;

uint32_t mini_crc32(const uint8_t *data, size_t len);
uint64_t mini_fnv1a64(const uint8_t *data, size_t len);
int32_t mini_stats(const uint8_t *data, size_t len, MiniStats *out);

#endif
