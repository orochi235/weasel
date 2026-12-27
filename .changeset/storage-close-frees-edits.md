---
'@weasel-js/storage': patch
---

A record cache closed or stopped before its first read lands lets go of the edits it held for that read.

<!-- entry: fix perf -->
