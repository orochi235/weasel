---
'@weasel-js/audio': patch
---

A scheduler pass fires a large batch in time linear in its size; one of a few hundred thousand callbacks took minutes.

<!-- entry: fix perf -->
