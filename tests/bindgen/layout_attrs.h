struct packed_pair {
    char tag;
    int value;
} __attribute__((packed));

#pragma pack(push, 1)
struct pragma_pair {
    char tag;
    long long value;
};
#pragma pack(pop)

struct cache_aligned {
    unsigned long long x;
} __attribute__((aligned(64)));
