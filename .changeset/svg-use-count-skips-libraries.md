---
'@weasel-js/svg': patch
---

`parseSvg` opens a document with many `<use>` references to a group holding a large `<defs>` library faster.

<!-- entry: fix perf -->
