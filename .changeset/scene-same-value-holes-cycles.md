---
"@weasel-js/core": patch
---

A data or pose edit from a sparse array to one holding values lands, and an edit of cyclic plain data compares by shape instead of overflowing the stack.

Comparing holes and symbol keys correctly costs time: writing equal nested data to 300 nodes takes 0.74 ms where it took 0.37 ms, nested data that changed 1.08 ms where it took 0.88 ms; pose writes are unchanged.

<!-- entry: fix perf -->
