---
"@weasel-js/core": patch
---

A long-lived scene whose layers are added and removed no longer grows the render index's layer table with every layer id it has seen.

<!-- entry: fix perf -->
