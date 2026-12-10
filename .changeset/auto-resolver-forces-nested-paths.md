---
'@weasel-js/labkit': patch
---

An `.auto(fn)` resolver reading a nested auto leaf, such as `c.grid.size`, gets its resolved value whatever order the schema declares them in, and a loop through a nested leaf throws `auto resolver cycle`.

<!-- entry: fix -->
