#pragma pack(2)
/* `#pragma pack(2)` sets a max field alignment of 2, which `@packed` (pack 1) cannot express. */
struct pragma_pair2 {
    char tag;
    int value;
};
