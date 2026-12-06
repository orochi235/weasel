---
"@weasel-js/plot": patch
---

A gantt end date dragged before its task's start is written as the first date the `dateFormat` writes not before the start, so it reads back no earlier.

<!-- entry: fix -->
