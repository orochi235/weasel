---
'@weasel-js/prefs': patch
---

`flush`, `read`, and `whenRead` go to storage while a prefs store is held, so `flush` sends the writes queued before the hold.

<!-- entry: fix -->
