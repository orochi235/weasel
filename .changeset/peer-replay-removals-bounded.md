---
"@weasel-js/core": patch
---

A scene replaying another's history no longer keeps an entry per removed node

Its bookkeeping stays proportional to the removed nodes still held.

<!-- entry: fix perf -->
