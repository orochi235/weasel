---
"@weasel-js/plot": patch
---

Dragging a gantt task's date end back to its start writes the first date its format can write from there, and a drag whose only writable dates fall before the start is refused rather than stored.

<!-- entry: fix -->
