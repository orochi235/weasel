---
"@weasel-js/core": patch
---

A scene that replays another scene's history no longer keeps an entry for every node the other permanently removed: its bookkeeping stays proportional to the removed nodes still held.

<!-- entry: fix perf -->
