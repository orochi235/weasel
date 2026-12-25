---
"@weasel-js/registry": patch
---

`deepEqual` compares plain, dense values without allocating its cycle bookkeeping, about twice as fast on nested data as before.

<!-- entry: perf -->
