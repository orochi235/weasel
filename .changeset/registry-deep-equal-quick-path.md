---
"@weasel-js/registry": patch
---

`deepEqual` compares plain, dense values without allocating its cycle bookkeeping, several times faster on nested data.

<!-- entry: perf -->
