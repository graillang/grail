#include "mini_crc.h"

uint32_t mini_crc32(const uint8_t *data, size_t len) {
    uint32_t crc = 0xFFFFFFFFu;
    for (size_t i = 0; i < len; i++) {
        crc ^= (uint32_t)data[i];
        for (int b = 0; b < 8; b++) {
            uint32_t mask = -(crc & 1u);
            crc = (crc >> 1) ^ (0xEDB88320u & mask);
        }
    }
    return ~crc;
}

uint64_t mini_fnv1a64(const uint8_t *data, size_t len) {
    uint64_t h = 14695981039346656037ULL;
    for (size_t i = 0; i < len; i++) {
        h ^= (uint64_t)data[i];
        h *= 1099511628211ULL;
    }
    return h;
}

int32_t mini_stats(const uint8_t *data, size_t len, MiniStats *out) {
    if (!out) return -1;
    out->bytes = (uint64_t)len;
    out->byte_sum = 0;
    out->crc32 = mini_crc32(data, len);
    out->min_byte = len ? 255 : 0;
    out->max_byte = 0;
    out->pad = 0;
    for (size_t i = 0; i < len; i++) {
        uint8_t v = data[i];
        out->byte_sum += (uint64_t)v;
        if (v < out->min_byte) out->min_byte = v;
        if (v > out->max_byte) out->max_byte = v;
    }
    return 0;
}
