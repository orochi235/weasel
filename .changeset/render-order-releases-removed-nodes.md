---
"@weasel-js/core": patch
---

A scene lets go of removed nodes as soon as its structure changes, even when nothing paints or reads its render order again.

<!-- entry: fix perf -->
