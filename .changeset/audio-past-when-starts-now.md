---
'@weasel-js/audio': patch
---

A voice played with a start time already past, negative included, starts now on every path: a buffer no longer drops as failed, and `'oldest'` ranks it by when it actually started.

<!-- entry: fix -->
