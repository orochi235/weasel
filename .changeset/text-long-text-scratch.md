---
'@weasel-js/text': patch
---

Laying out a text longer than 65,536 characters no longer keeps scratch of its size held afterwards.

Its measured characters are let go too, rather than held until the next layout.

<!-- entry: fix perf -->
