---
'@weasel-js/audio': patch
---

A scheduler's `cancelKey`, `clear` and `stop` called from `onLate` reach the event being reported.

<!-- entry: fix -->
