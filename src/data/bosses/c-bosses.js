// c-bosses.js — five C boss encounters (9 bugs each). See boss-builder.js for how the buggy program is derived.
// Note: no C compiler is available in the project's test environment, so these are checked structurally
// (every patch applies exactly once, bug counts, verifier accept/reject) and reviewed by hand, not executed.
import { defineBoss } from '../boss-builder.js';

export const cBosses = [
  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-c-inventory',
    name: 'The Heap Hydra',
    title: 'Devourer of Allocations',
    zone: 'Segfault Swamp',
    icon: 'boxes',
    language: 'c',
    difficulty: 'Brutal',
    subtitle: 'Allocation sizes, growth, ownership, shifting and teardown order',
    briefing: 'The Hydra manages a dynamic inventory on the heap and grows a new head for every mistake: undersized blocks, uninitialised fields, a terminator that does not fit, a loop that reads one slot too far, memory that is never returned and memory that is returned twice in the wrong order. The program compiles cleanly. Run it under a sanitizer in your head and cut off all nine heads.',
    timeLimitSeconds: 1000,
    xpReward: 1000,
    coinReward: 250,
    correctCode: String.raw`#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct {
    char *name;
    int qty;
    double price;
} Item;

typedef struct {
    Item *items;
    size_t count;
    size_t cap;
} Inventory;

Inventory *inv_create(void) {
    Inventory *inv = malloc(sizeof(Inventory));
    if (inv == NULL) return NULL;
    inv->count = 0;
    inv->cap = 2;
    inv->items = malloc(inv->cap * sizeof(Item));
    if (inv->items == NULL) {
        free(inv);
        return NULL;
    }
    return inv;
}

int inv_add(Inventory *inv, const char *name, int qty, double price) {
    if (inv->count == inv->cap) {
        size_t newcap = inv->cap * 2;
        Item *grown = realloc(inv->items, newcap * sizeof(Item));
        if (grown == NULL) return -1;
        inv->items = grown;
        inv->cap = newcap;
    }
    Item *slot = &inv->items[inv->count];
    slot->name = malloc(strlen(name) + 1);
    if (slot->name == NULL) return -1;
    strcpy(slot->name, name);
    slot->qty = qty;
    slot->price = price;
    inv->count++;
    return 0;
}

int inv_find(const Inventory *inv, const char *name) {
    for (size_t i = 0; i < inv->count; i++) {
        if (strcmp(inv->items[i].name, name) == 0) return (int)i;
    }
    return -1;
}

int inv_remove(Inventory *inv, const char *name) {
    int idx = inv_find(inv, name);
    if (idx < 0) return -1;
    free(inv->items[idx].name);
    for (size_t i = (size_t)idx; i + 1 < inv->count; i++) {
        inv->items[i] = inv->items[i + 1];
    }
    inv->count--;
    return 0;
}

double inv_total(const Inventory *inv) {
    double total = 0.0;
    for (size_t i = 0; i < inv->count; i++) {
        total += inv->items[i].qty * inv->items[i].price;
    }
    return total;
}

void inv_free(Inventory *inv) {
    for (size_t i = 0; i < inv->count; i++) {
        free(inv->items[i].name);
    }
    free(inv->items);
    free(inv);
}

int main(void) {
    Inventory *inv = inv_create();
    if (inv == NULL) return 1;
    inv_add(inv, "rope", 3, 2.50);
    inv_add(inv, "torch", 10, 0.75);
    inv_add(inv, "lantern", 1, 12.40);
    inv_add(inv, "map", 2, 4.25);
    inv_remove(inv, "torch");
    printf("items=%zu total=%.2f\n", inv->count, inv_total(inv));
    inv_free(inv);
    return 0;
}
`,
    patches: [
      {
        name: 'Container allocated with the size of a pointer',
        find: 'malloc(sizeof(Inventory));',
        replace: 'malloc(sizeof(Inventory *));',
        symptom: 'AddressSanitizer: heap-buffer-overflow WRITE of size 8 inside inv_create (8 bytes allocated, 24 needed)',
        why: 'sizeof(Inventory *) is the size of a pointer, not of the struct it points to. Use sizeof(Inventory) (or sizeof *inv) so the allocation matches the type.'
      },
      {
        name: 'Element count is never initialised',
        find: String.raw`    inv->count = 0;
    inv->cap = 2;`,
        replace: String.raw`    inv->cap = 2;`,
        symptom: 'MemorySanitizer: use-of-uninitialized-value reading inv->count after inv_create; the first inv_add writes far outside the array',
        why: 'malloc returns uninitialised memory. Every field of a freshly allocated struct must be set before it is read.'
      },
      {
        name: 'Growth allocates bytes instead of elements',
        find: 'Item *grown = realloc(inv->items, newcap * sizeof(Item));',
        replace: 'Item *grown = realloc(inv->items, newcap);',
        symptom: 'adding a third item: AddressSanitizer heap-buffer-overflow WRITE in inv_add after the array grew',
        why: 'realloc takes a size in bytes. newcap counts elements, so the byte size is newcap * sizeof(Item).'
      },
      {
        name: 'No room for the string terminator',
        find: 'slot->name = malloc(strlen(name) + 1);',
        replace: 'slot->name = malloc(strlen(name));',
        symptom: 'AddressSanitizer: heap-buffer-overflow WRITE of size 1 in strcpy called from inv_add',
        why: 'strlen does not count the terminating NUL byte, but strcpy writes it. The buffer needs strlen(name) + 1 bytes.'
      },
      {
        name: 'Search reads one entry past the end',
        find: String.raw`i < inv->count; i++) {
        if (strcmp(inv->items[i].name, name) == 0)`,
        replace: String.raw`i <= inv->count; i++) {
        if (strcmp(inv->items[i].name, name) == 0)`,
        symptom: 'inv_find of a name that is not stored -> expected -1, got a crash inside strcmp (garbage name pointer)',
        why: 'Valid indexes are 0 to count - 1. Using <= inspects items[count], which is not a live entry.'
      },
      {
        name: 'Removed item\'s name is never released',
        find: '    free(inv->items[idx].name);\n',
        replace: '',
        symptom: 'LeakSanitizer: 5 bytes in 1 object leaked, allocated by inv_add, after inv_remove',
        why: 'The array slot is overwritten by the shift loop, which loses the only pointer to the name. Free it before shifting.'
      },
      {
        name: 'Shift loop copies from past the last entry',
        find: 'i + 1 < inv->count; i++) {',
        replace: 'i < inv->count; i++) {',
        symptom: 'inv_remove on a full inventory: AddressSanitizer heap-buffer-overflow READ of size 24',
        why: 'items[i + 1] must exist. The loop has to stop when i + 1 reaches count, otherwise it reads one slot beyond the live data.'
      },
      {
        name: 'Total accumulated in an int',
        find: 'double total = 0.0;',
        replace: 'int total = 0;',
        symptom: 'inv_total for rope 3 x 2.50, lantern 1 x 12.40, map 2 x 4.25 -> expected 28.40, got 27.00',
        why: 'Adding a double into an int truncates after every step, so the cents disappear. The accumulator must have the same type as the values.'
      },
      {
        name: 'Container freed before its own array',
        find: String.raw`    free(inv->items);
    free(inv);
}`,
        replace: String.raw`    free(inv);
    free(inv->items);
}`,
        symptom: 'AddressSanitizer: heap-use-after-free READ of size 8 in inv_free',
        why: 'inv->items is read after inv itself has been freed. Release inner allocations first and the owning struct last.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-c-text',
    name: 'The Tokenizer Wraith',
    title: 'Whisperer of Unterminated Strings',
    zone: 'Segfault Swamp',
    icon: 'text-cursor-input',
    language: 'c',
    difficulty: 'Brutal',
    subtitle: 'strncpy, trimming, errno, long vs int, loop control, buffer sizing and array parameters',
    briefing: 'The Wraith feeds on text and leaves strings without their terminators. Its helpers truncate, trim and reverse; they parse numbers, test palindromes, join words and count letters, and every one of them is wrong in a way the compiler happily accepts. Nine defects hide in these routines.',
    timeLimitSeconds: 1000,
    xpReward: 1100,
    coinReward: 270,
    correctCode: String.raw`#include <ctype.h>
#include <errno.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define MAX_WORD 16

void copy_word(char *dst, const char *src) {
    strncpy(dst, src, MAX_WORD - 1);
    dst[MAX_WORD - 1] = '\0';
}

char *trim(char *s) {
    while (isspace((unsigned char)*s)) s++;
    if (*s == '\0') return s;
    char *end = s + strlen(s) - 1;
    while (end > s && isspace((unsigned char)*end)) end--;
    end[1] = '\0';
    return s;
}

void reverse(char *s) {
    size_t n = strlen(s);
    for (size_t i = 0; i < n / 2; i++) {
        char tmp = s[i];
        s[i] = s[n - 1 - i];
        s[n - 1 - i] = tmp;
    }
}

int parse_int(const char *text, int *out) {
    char *end;
    errno = 0;
    long v = strtol(text, &end, 10);
    if (end == text || *end != '\0') return -1;
    if (errno == ERANGE || v > INT_MAX || v < INT_MIN) return -1;
    *out = (int)v;
    return 0;
}

int is_palindrome(const char *s) {
    size_t i = 0;
    size_t j = strlen(s);
    while (i < j) {
        if (!isalnum((unsigned char)s[i])) { i++; continue; }
        if (!isalnum((unsigned char)s[j - 1])) { j--; continue; }
        if (tolower((unsigned char)s[i]) != tolower((unsigned char)s[j - 1])) return 0;
        i++;
        j--;
    }
    return 1;
}

int join_words(char *out, size_t cap, const char *a, const char *b) {
    size_t need = strlen(a) + 1 + strlen(b) + 1;
    if (need > cap) return -1;
    snprintf(out, cap, "%s %s", a, b);
    return 0;
}

void letter_counts(const char *s, int counts[26]) {
    memset(counts, 0, 26 * sizeof(int));
    for (; *s != '\0'; s++) {
        if (isalpha((unsigned char)*s)) {
            counts[tolower((unsigned char)*s) - 'a']++;
        }
    }
}

int main(void) {
    char word[MAX_WORD];
    copy_word(word, "extraordinarily-long-token");
    char padded[] = "  hello  ";
    char *clean = trim(padded);
    char rev[] = "hunter";
    reverse(rev);
    int value = 0;
    int ok = parse_int("42", &value);
    int counts[26];
    letter_counts("Hello", counts);
    char joined[16];
    join_words(joined, sizeof joined, "bug", "hunt");
    printf("%s|%s|%s|%d|%d|%d|%s\n", word, clean, rev, ok, value, is_palindrome("A man, a plan, a canal: Panama"), joined);
    printf("l=%d\n", counts['l' - 'a']);
    return 0;
}
`,
    patches: [
      {
        name: 'strncpy result is not terminated',
        find: String.raw`    strncpy(dst, src, MAX_WORD - 1);
    dst[MAX_WORD - 1] = '\0';`,
        replace: String.raw`    strncpy(dst, src, MAX_WORD);`,
        symptom: 'copy_word(buf, "extraordinarily-long-token") then printf("%s") -> expected "extraordinarily", got extra garbage bytes after it',
        why: 'strncpy does not append a NUL when the source is at least n bytes long. Copy at most MAX_WORD - 1 bytes and terminate explicitly.'
      },
      {
        name: 'Trim cuts the last real character',
        find: "end[1] = '\\0';",
        replace: "end[0] = '\\0';",
        symptom: 'trim("  hello  ") -> expected "hello", got "hell"',
        why: 'After the backwards scan end points at the LAST NON-space character. The terminator belongs one position after it.'
      },
      {
        name: 'Reverse swaps every pair twice',
        find: 'for (size_t i = 0; i < n / 2; i++) {',
        replace: 'for (size_t i = 0; i < n; i++) {',
        symptom: 'reverse("hunter") -> expected "retnuh", got "hunter" (unchanged)',
        why: 'Looping over the whole string swaps each pair once going out and once coming back, which restores the original. Only half the positions may be swapped.'
      },
      {
        name: 'errno is not cleared before strtol',
        find: '    errno = 0;\n',
        replace: '',
        symptom: 'parse_int("99999999999999999999") fails, then parse_int("42") -> expected 0 with value 42, got -1 (stale ERANGE)',
        why: 'strtol never resets errno on success. A leftover ERANGE from an earlier call is misread as a fresh range error.'
      },
      {
        name: 'strtol result narrowed to int',
        find: 'long v = strtol(text, &end, 10);',
        replace: 'int v = strtol(text, &end, 10);',
        symptom: 'parse_int("4294967297", &x) -> expected -1 (out of range), got 0 with x == 1',
        why: 'Storing the long into an int truncates it before the range checks run, so the INT_MAX / INT_MIN tests can never fire.'
      },
      {
        name: 'Skipping trailing punctuation drops the comparison guard',
        find: 'if (!isalnum((unsigned char)s[j - 1])) { j--; continue; }',
        replace: 'if (!isalnum((unsigned char)s[j - 1])) { j--; }',
        symptom: 'is_palindrome("aa??") -> expected 1, got 0 (compares a letter with "?")',
        why: 'After skipping a non-alphanumeric character the loop must restart so the new character is re-checked. Without continue the comparison runs on punctuation.'
      },
      {
        name: 'Required buffer size ignores the separator',
        find: 'size_t need = strlen(a) + 1 + strlen(b) + 1;',
        replace: 'size_t need = strlen(a) + strlen(b) + 1;',
        symptom: 'join_words(buf, 8, "bug", "hunt") needs 9 bytes -> expected -1, got 0 and the silently truncated text "bug hun"',
        why: 'The result holds both words, one space and the terminator: len(a) + 1 + len(b) + 1.'
      },
      {
        name: 'memset uses the size of a pointer',
        find: 'memset(counts, 0, 26 * sizeof(int));',
        replace: 'memset(counts, 0, sizeof(counts));',
        symptom: 'letter_counts called twice on the same array -> expected fresh counts, got values from the first call still present',
        why: 'An array parameter decays to a pointer, so sizeof(counts) is 8, not 104. Only the first two ints were cleared.'
      },
      {
        name: 'Letter index computed from the wrong base',
        find: "counts[tolower((unsigned char)*s) - 'a']++;",
        replace: "counts[tolower((unsigned char)*s) - 'A']++;",
        symptom: 'letter_counts("Hello") -> expected counts[l - a] == 2, got a stack buffer overflow (index 43 of 26)',
        why: 'tolower() returns a lowercase letter, so the offset must be taken from the lowercase base. Subtracting \'A\' shifts every index by 32.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-c-list',
    name: 'The Chain Golem',
    title: 'Colossus of Dangling Links',
    zone: 'Segfault Swamp',
    icon: 'link',
    language: 'c',
    difficulty: 'Brutal',
    subtitle: 'Linked-list construction, splicing, deletion, reversal, indexing and teardown',
    briefing: 'The Golem is a linked list that cannot hold itself together. Nodes that point nowhere sensible, splices written in the wrong order, a head that is never updated, a reversal that returns the wrong end, and a teardown that touches what it just freed. Nine faults. Walk the pointers on paper.',
    timeLimitSeconds: 1100,
    xpReward: 1200,
    coinReward: 290,
    correctCode: String.raw`#include <stdio.h>
#include <stdlib.h>

typedef struct Node {
    int value;
    struct Node *next;
} Node;

Node *node_new(int value) {
    Node *n = malloc(sizeof(Node));
    if (n == NULL) return NULL;
    n->value = value;
    n->next = NULL;
    return n;
}

Node *push_front(Node *head, int value) {
    Node *n = node_new(value);
    if (n == NULL) return head;
    n->next = head;
    return n;
}

Node *push_back(Node *head, int value) {
    Node *n = node_new(value);
    if (n == NULL) return head;
    if (head == NULL) return n;
    Node *cur = head;
    while (cur->next != NULL) cur = cur->next;
    cur->next = n;
    return head;
}

Node *insert_sorted(Node *head, int value) {
    Node *n = node_new(value);
    if (n == NULL) return head;
    if (head == NULL || value < head->value) {
        n->next = head;
        return n;
    }
    Node *cur = head;
    while (cur->next != NULL && cur->next->value < value) cur = cur->next;
    n->next = cur->next;
    cur->next = n;
    return head;
}

Node *delete_value(Node *head, int value) {
    Node *prev = NULL;
    Node *cur = head;
    while (cur != NULL) {
        if (cur->value == value) {
            if (prev == NULL) head = cur->next;
            else prev->next = cur->next;
            free(cur);
            return head;
        }
        prev = cur;
        cur = cur->next;
    }
    return head;
}

Node *reverse(Node *head) {
    Node *prev = NULL;
    while (head != NULL) {
        Node *next = head->next;
        head->next = prev;
        prev = head;
        head = next;
    }
    return prev;
}

int length(const Node *head) {
    int n = 0;
    for (; head != NULL; head = head->next) n++;
    return n;
}

int nth(const Node *head, int index, int *out) {
    if (index < 0) return -1;
    while (head != NULL && index > 0) {
        head = head->next;
        index--;
    }
    if (head == NULL) return -1;
    *out = head->value;
    return 0;
}

void free_all(Node *head) {
    while (head != NULL) {
        Node *next = head->next;
        free(head);
        head = next;
    }
}

int main(void) {
    Node *list = NULL;
    list = push_back(list, 3);
    list = push_back(list, 5);
    list = push_front(list, 1);
    Node *sorted = NULL;
    sorted = insert_sorted(sorted, 4);
    sorted = insert_sorted(sorted, 2);
    sorted = insert_sorted(sorted, 6);
    sorted = delete_value(sorted, 2);
    list = reverse(list);
    int second = 0;
    nth(list, 1, &second);
    printf("len=%d second=%d sorted=%d\n", length(list), second, length(sorted));
    free_all(list);
    free_all(sorted);
    return 0;
}
`,
    patches: [
      {
        name: 'New node\'s next pointer is left uninitialised',
        find: String.raw`    n->value = value;
    n->next = NULL;`,
        replace: String.raw`    n->value = value;`,
        symptom: 'a one-node list -> expected length 1, got a traversal that runs off the end (MemorySanitizer: uninitialised next)',
        why: 'malloc does not zero memory. A node that is not linked to anything must have next set to NULL, otherwise every traversal chases garbage.'
      },
      {
        name: 'Front insertion links the node to itself',
        find: String.raw`    n->next = head;
    return n;
}

Node *push_back`,
        replace: String.raw`    head = n;
    n->next = head;
    return n;
}

Node *push_back`,
        symptom: 'push_front(list, 1) onto [3, 5] -> expected length 3, got an endless loop (the new node points to itself)',
        why: 'head is overwritten with n before it is stored, so n->next = head makes the node its own successor and the old list is lost.'
      },
      {
        name: 'Tail walk runs off the end',
        find: 'while (cur->next != NULL) cur = cur->next;',
        replace: 'while (cur != NULL) cur = cur->next;',
        symptom: 'push_back(list, 5) on a non-empty list -> expected 5 appended at the end, got SIGSEGV (NULL dereference)',
        why: 'The loop must stop ON the last node (cur->next == NULL). Testing cur itself walks one step further and then dereferences NULL.'
      },
      {
        name: 'Empty list is not handled in sorted insert',
        find: 'if (head == NULL || value < head->value) {',
        replace: 'if (value < head->value) {',
        symptom: 'insert_sorted(NULL, 4) -> expected the list [4], got SIGSEGV',
        why: 'The head can be NULL. The NULL test has to come first and short-circuit the dereference in the second operand.'
      },
      {
        name: 'Splice assignments are in the wrong order',
        find: String.raw`    n->next = cur->next;
    cur->next = n;`,
        replace: String.raw`    cur->next = n;
    n->next = cur->next;`,
        symptom: 'insert_sorted(list [2, 6], 4) -> expected [2, 4, 6], got the node 4 pointing at itself and 6 lost',
        why: 'The new node must first take over cur\'s old successor. Updating cur->next first overwrites the only reference to the rest of the list.'
      },
      {
        name: 'Deleting the head dereferences a NULL predecessor',
        find: String.raw`            if (prev == NULL) head = cur->next;
            else prev->next = cur->next;`,
        replace: String.raw`            prev->next = cur->next;`,
        symptom: 'delete_value(list, value of the first node) -> expected the head removed, got SIGSEGV',
        why: 'The first node has no predecessor. Removing it means moving the head pointer, not writing through prev.'
      },
      {
        name: 'Reverse returns the exhausted cursor',
        find: 'return prev;',
        replace: 'return head;',
        symptom: 'reverse([1, 3, 5]) -> expected [5, 3, 1], got NULL (the whole list is lost and leaked)',
        why: 'When the loop ends head is NULL. The new first node is prev, the last node that was processed.'
      },
      {
        name: 'Index walk steps one node too far',
        find: 'while (head != NULL && index > 0) {',
        replace: 'while (head != NULL && index >= 0) {',
        symptom: 'nth(list [5, 3, 1], 1, &out) -> expected 3, got 1',
        why: 'To reach index k the loop must advance exactly k times. With >= 0 it advances k + 1 times.'
      },
      {
        name: 'Teardown reads a node after freeing it',
        find: String.raw`        Node *next = head->next;
        free(head);
        head = next;`,
        replace: String.raw`        free(head);
        head = head->next;`,
        symptom: 'AddressSanitizer: heap-use-after-free READ of size 8 in free_all',
        why: 'head->next is read after head was freed. Save the successor first, free the node, then advance.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-c-ring',
    name: 'The Ring Warden',
    title: 'Keeper of Bits and Wraparound',
    zone: 'Segfault Swamp',
    icon: 'circle-dashed',
    language: 'c',
    difficulty: 'Brutal',
    subtitle: 'Ring buffer indexes, checksum folding, shifts, signedness and masks',
    briefing: 'The Warden polices a ring buffer and a bag of bit tricks: a checksum that loses its carry, a rotate that shifts by the word size, a population count that never ends on negative values, a mask that clears everything else. Nine defects, all in code that looks like textbook embedded C.',
    timeLimitSeconds: 1100,
    xpReward: 1300,
    coinReward: 310,
    correctCode: String.raw`#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define RING_CAP 8

typedef struct {
    uint8_t data[RING_CAP];
    size_t head;
    size_t tail;
    size_t count;
} Ring;

void ring_init(Ring *r) {
    memset(r, 0, sizeof(*r));
}

int ring_push(Ring *r, uint8_t value) {
    if (r->count == RING_CAP) return -1;
    r->data[r->tail] = value;
    r->tail = (r->tail + 1) % RING_CAP;
    r->count++;
    return 0;
}

int ring_pop(Ring *r, uint8_t *out) {
    if (r->count == 0) return -1;
    *out = r->data[r->head];
    r->head = (r->head + 1) % RING_CAP;
    r->count--;
    return 0;
}

uint16_t checksum16(const uint8_t *buf, size_t len) {
    uint32_t sum = 0;
    for (size_t i = 0; i < len; i++) {
        sum += buf[i];
    }
    while (sum >> 16) {
        sum = (sum & 0xFFFF) + (sum >> 16);
    }
    return (uint16_t)(~sum & 0xFFFF);
}

uint32_t rotl32(uint32_t x, unsigned n) {
    n &= 31;
    if (n == 0) return x;
    return (x << n) | (x >> (32 - n));
}

int popcount32(uint32_t x) {
    int bits = 0;
    while (x != 0) {
        bits += (int)(x & 1u);
        x >>= 1;
    }
    return bits;
}

uint32_t set_bit(uint32_t x, unsigned pos) {
    return x | (1u << pos);
}

uint32_t clear_bit(uint32_t x, unsigned pos) {
    return x & ~(1u << pos);
}

int32_t avg_u8(const uint8_t *buf, size_t len) {
    if (len == 0) return 0;
    int32_t total = 0;
    for (size_t i = 0; i < len; i++) total += buf[i];
    return total / (int32_t)len;
}

int main(void) {
    Ring r;
    ring_init(&r);
    for (uint8_t i = 1; i <= 10; i++) ring_push(&r, i);
    uint8_t first = 0, second = 0;
    ring_pop(&r, &first);
    ring_pop(&r, &second);
    uint8_t msg[] = {0x12, 0xF4, 0x07, 0xFF};
    printf("first=%u second=%u cks=%04X rot=%08X pop=%d\n", (unsigned)first, (unsigned)second,
           (unsigned)checksum16(msg, 4), (unsigned)rotl32(0x80000001u, 4), popcount32(0xF0F0u));
    printf("set=%u clear=%u avg=%d\n", (unsigned)set_bit(0u, 31), (unsigned)clear_bit(0xFFu, 3), (int)avg_u8(msg, 0));
    return 0;
}
`,
    patches: [
      {
        name: 'Ring never reports itself full',
        find: 'if (r->count == RING_CAP) return -1;',
        replace: 'if (r->count > RING_CAP) return -1;',
        symptom: 'pushing 10 values into an 8-slot ring -> expected the last two pushes rejected (-1), got all accepted and count == 10',
        why: 'count can never exceed the capacity, so > never triggers. The ring is full exactly when count equals the capacity.'
      },
      {
        name: 'Tail index does not wrap',
        find: 'r->tail = (r->tail + 1) % RING_CAP;',
        replace: 'r->tail = r->tail + 1;',
        symptom: 'push 8 values, pop 1, push 1 more -> expected the new value stored in slot 0, got a write past the end of data[]',
        why: 'A ring buffer advances its indexes modulo the capacity. Without the wrap the tail walks off the array after the first lap.'
      },
      {
        name: 'Pop reads from the write end',
        find: '*out = r->data[r->head];',
        replace: '*out = r->data[r->tail];',
        symptom: 'push 1, 2, 3 then pop -> expected 1, got 0',
        why: 'Values leave from the head (oldest) side. Reading data[tail] returns the next slot to be written, which holds stale or zero data.'
      },
      {
        name: 'Checksum accumulator is too narrow',
        find: 'uint32_t sum = 0;',
        replace: 'uint16_t sum = 0;',
        symptom: 'checksum16 of 400 bytes of 0xFF -> expected 0x718E, got 0x718F (the carry out of bit 15 is lost)',
        why: 'A 16-bit accumulator wraps modulo 65536 and the end-around carry fold never sees the overflow. Sum into 32 bits and fold afterwards.'
      },
      {
        name: 'Carry fold masks off the high byte',
        find: 'sum = (sum & 0xFFFF) + (sum >> 16);',
        replace: 'sum = (sum & 0xFF) + (sum >> 16);',
        symptom: 'checksum16 of 400 bytes of 0xFF -> expected 0x718E, got 0xFF8E',
        why: 'Folding the carries needs the whole low 16 bits (0xFFFF). Masking with 0xFF throws away bits 8 to 15 of the running sum.'
      },
      {
        name: 'Rotate by zero shifts by the full word',
        find: '    if (n == 0) return x;\n',
        replace: '',
        symptom: 'rotl32(0xDEADBEEF, 0) -> expected 0xDEADBEEF, got undefined behaviour (x >> 32) that yields 0xFFFFFFFF on some compilers',
        why: 'Shifting a 32-bit value by 32 is undefined in C. A rotate by 0 must be handled before computing 32 - n.'
      },
      {
        name: 'Population count on a signed value',
        find: 'int popcount32(uint32_t x) {',
        replace: 'int popcount32(int32_t x) {',
        symptom: 'popcount32(0xFFFFFFFF) -> expected 32, got an endless loop (arithmetic right shift keeps the sign bit set)',
        why: 'Right-shifting a negative signed value fills with copies of the sign bit, so x never reaches 0. Use an unsigned type for bit manipulation.'
      },
      {
        name: 'Clearing a bit clears everything else',
        find: 'return x & ~(1u << pos);',
        replace: 'return x & (1u << pos);',
        symptom: 'clear_bit(0xFF, 3) -> expected 0xF7, got 0x08',
        why: 'To clear one bit the mask must be inverted first. ANDing with the plain mask keeps only that bit and zeroes the rest.'
      },
      {
        name: 'Average of nothing divides by zero',
        find: '    if (len == 0) return 0;\n',
        replace: '',
        symptom: 'avg_u8(buf, 0) -> expected 0, got SIGFPE (integer division by zero)',
        why: 'An empty buffer makes the divisor zero. The empty case has to be answered before the division.'
      }
    ]
  }),

  // ---------------------------------------------------------------------------------------------------------
  defineBoss({
    id: 'boss-c-matrix',
    name: 'The Matrix Leviathan',
    title: 'Sovereign of Strides and Shapes',
    zone: 'Segfault Swamp',
    icon: 'grid-3x3',
    language: 'c',
    difficulty: 'Brutal',
    subtitle: 'Dynamic 2-D storage, row-major indexing, shapes, loop bounds and floating point',
    briefing: 'The Leviathan stores matrices in flat heap arrays and has forgotten every rule about their shape: allocation sizes, row strides, the compatibility test, result dimensions, loop limits, the diagonal and the meaning of "equal" for doubles. Nine defects, none of which stops the compiler.',
    timeLimitSeconds: 1200,
    xpReward: 1400,
    coinReward: 330,
    correctCode: String.raw`#include <float.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

typedef struct {
    size_t rows;
    size_t cols;
    double *cells;
} Matrix;

Matrix *mat_create(size_t rows, size_t cols) {
    Matrix *m = malloc(sizeof(Matrix));
    if (m == NULL) return NULL;
    m->rows = rows;
    m->cols = cols;
    m->cells = calloc(rows * cols, sizeof(double));
    if (m->cells == NULL) {
        free(m);
        return NULL;
    }
    return m;
}

double mat_get(const Matrix *m, size_t r, size_t c) {
    return m->cells[r * m->cols + c];
}

void mat_set(Matrix *m, size_t r, size_t c, double v) {
    m->cells[r * m->cols + c] = v;
}

Matrix *mat_mul(const Matrix *a, const Matrix *b) {
    if (a->cols != b->rows) return NULL;
    Matrix *out = mat_create(a->rows, b->cols);
    if (out == NULL) return NULL;
    for (size_t i = 0; i < a->rows; i++) {
        for (size_t j = 0; j < b->cols; j++) {
            double sum = 0.0;
            for (size_t k = 0; k < a->cols; k++) {
                sum += mat_get(a, i, k) * mat_get(b, k, j);
            }
            mat_set(out, i, j, sum);
        }
    }
    return out;
}

Matrix *mat_transpose(const Matrix *m) {
    Matrix *t = mat_create(m->cols, m->rows);
    if (t == NULL) return NULL;
    for (size_t i = 0; i < m->rows; i++) {
        for (size_t j = 0; j < m->cols; j++) {
            mat_set(t, j, i, mat_get(m, i, j));
        }
    }
    return t;
}

double mat_trace(const Matrix *m) {
    size_t n = m->rows < m->cols ? m->rows : m->cols;
    double trace = 0.0;
    for (size_t i = 0; i < n; i++) trace += mat_get(m, i, i);
    return trace;
}

double mat_max(const Matrix *m) {
    double best = -DBL_MAX;
    for (size_t i = 0; i < m->rows * m->cols; i++) {
        if (m->cells[i] > best) best = m->cells[i];
    }
    return best;
}

double mat_stddev(const Matrix *m) {
    size_t n = m->rows * m->cols;
    if (n == 0) return 0.0;
    double mean = 0.0;
    for (size_t i = 0; i < n; i++) mean += m->cells[i];
    mean /= (double)n;
    double var = 0.0;
    for (size_t i = 0; i < n; i++) {
        double d = m->cells[i] - mean;
        var += d * d;
    }
    return sqrt(var / (double)n);
}

int mat_equal(const Matrix *a, const Matrix *b) {
    if (a->rows != b->rows || a->cols != b->cols) return 0;
    for (size_t i = 0; i < a->rows * a->cols; i++) {
        if (fabs(a->cells[i] - b->cells[i]) > 1e-9) return 0;
    }
    return 1;
}

void mat_free(Matrix *m) {
    if (m == NULL) return;
    free(m->cells);
    free(m);
}

int main(void) {
    Matrix *a = mat_create(2, 3);
    Matrix *b = mat_create(3, 2);
    for (size_t i = 0; i < 2; i++) {
        for (size_t j = 0; j < 3; j++) {
            mat_set(a, i, j, (double)(i + j));
            mat_set(b, j, i, (double)(i * j + 1));
        }
    }
    Matrix *prod = mat_mul(a, b);
    Matrix *at = mat_transpose(a);
    Matrix *att = mat_transpose(at);
    printf("trace=%.1f max=%.1f sd=%.3f same=%d\n", mat_trace(prod), mat_max(prod), mat_stddev(prod), mat_equal(a, att));
    mat_free(a);
    mat_free(b);
    mat_free(prod);
    mat_free(at);
    mat_free(att);
    return 0;
}
`,
    patches: [
      {
        name: 'Cell storage is undersized and uninitialised',
        find: 'm->cells = calloc(rows * cols, sizeof(double));',
        replace: 'm->cells = malloc(rows * cols);',
        symptom: 'mat_create(2, 3) then filling it: AddressSanitizer heap-buffer-overflow (6 bytes allocated for 6 doubles); unwritten cells are not 0.0',
        why: 'malloc takes bytes, not elements, and does not zero the memory. The block needs rows * cols * sizeof(double) bytes, and calloc also clears it.'
      },
      {
        name: 'Row stride uses the wrong dimension',
        find: 'return m->cells[r * m->cols + c];',
        replace: 'return m->cells[r * m->rows + c];',
        symptom: 'a 2x3 matrix filled with mat_set -> mat_get(a, 1, 2) expected 3, got 2 (a different cell)',
        why: 'Row-major storage skips cols elements per row. mat_set already uses cols, so mat_get disagrees with it on every non-square matrix.'
      },
      {
        name: 'Compatibility test compares the wrong sizes',
        find: 'if (a->cols != b->rows) return NULL;',
        replace: 'if (a->cols != b->cols) return NULL;',
        symptom: 'mat_mul of a 2x3 and a 3x2 matrix -> expected a 2x2 product, got NULL (a valid pair is rejected)',
        why: 'A product A (m x n) times B (p x q) exists only when n == p, that is a->cols == b->rows.'
      },
      {
        name: 'Result allocated with the wrong shape',
        find: 'Matrix *out = mat_create(a->rows, b->cols);',
        replace: 'Matrix *out = mat_create(a->rows, a->cols);',
        symptom: 'mat_mul of a 2x3 and a 3x4 matrix -> expected a 2x4 result, got AddressSanitizer heap-buffer-overflow WRITE in mat_set',
        why: 'The product has a->rows rows and b->cols columns. Using a->cols allocates too little whenever b is wider than a.'
      },
      {
        name: 'Inner loop includes one extra term',
        find: 'for (size_t k = 0; k < a->cols; k++) {',
        replace: 'for (size_t k = 0; k <= a->cols; k++) {',
        symptom: 'mat_mul: every product cell is wrong and the last row triggers AddressSanitizer heap-buffer-overflow READ',
        why: 'The shared dimension has a->cols entries, indexed 0 to a->cols - 1. <= reads one element past each row.'
      },
      {
        name: 'Transpose result has the original shape',
        find: 'Matrix *t = mat_create(m->cols, m->rows);',
        replace: 'Matrix *t = mat_create(m->rows, m->cols);',
        symptom: 'mat_transpose of a 2x3 matrix -> expected a 3x2 matrix, got AddressSanitizer heap-buffer-overflow WRITE in mat_set',
        why: 'Transposing swaps the dimensions. The result must have m->cols rows and m->rows columns.'
      },
      {
        name: 'Diagonal length uses the larger side',
        find: 'size_t n = m->rows < m->cols ? m->rows : m->cols;',
        replace: 'size_t n = m->rows > m->cols ? m->rows : m->cols;',
        symptom: 'mat_trace of a 2x3 matrix -> expected the sum of 2 diagonal cells, got a read past the end of the diagonal',
        why: 'A non-square matrix has min(rows, cols) diagonal entries. Taking the maximum indexes a cell that does not exist.'
      },
      {
        name: 'Maximum starts at zero',
        find: 'double best = -DBL_MAX;',
        replace: 'double best = 0.0;',
        symptom: 'mat_max of a matrix whose cells are all negative -> expected -1.5, got 0.0',
        why: 'The running maximum must start below every possible value. Starting at 0.0 can never be beaten by a negative cell.'
      },
      {
        name: 'Doubles compared for exact equality',
        find: 'if (fabs(a->cells[i] - b->cells[i]) > 1e-9) return 0;',
        replace: 'if (a->cells[i] != b->cells[i]) return 0;',
        symptom: 'mat_equal of a matrix holding 0.1 + 0.2 and one holding 0.3 -> expected 1, got 0',
        why: 'Floating-point results of different computation paths differ in the last bits. Compare with a small tolerance instead of !=.'
      }
    ]
  })
];
