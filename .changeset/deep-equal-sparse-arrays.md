---
'@weasel-js/registry': patch
---

`deepEqual` compares two sparse arrays in time proportional to the entries they hold rather than their length.

<!-- entry: fix perf -->
