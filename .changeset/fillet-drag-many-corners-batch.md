---
'@weasel-js/path-tools': patch
---

Dragging a fillet with many corners selected sets each preview's corners in one pass, not one corner-array copy per corner.

<!-- entry: perf -->
