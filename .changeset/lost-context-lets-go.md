---
'@weasel-js/renderer': patch
---

A renderer whose GPU context is lost lets go of the images it drew from, without waiting for a restore

<!-- entry: fix perf -->
