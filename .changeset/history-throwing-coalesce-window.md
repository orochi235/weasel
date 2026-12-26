---
'@weasel-js/history': major
---

An edit is still recorded when a `coalesceWindowMs` function throws: it becomes an entry of its own, with a warning through `debug`.

A `now` that throws refuses the edit before any op writes.

<!-- entry: fix -->
