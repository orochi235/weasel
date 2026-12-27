---
'@weasel-js/storage': patch
---

A record cache sends nothing more once `stopWriting` is called, even when the adapter calls it in the middle of a batch.

<!-- entry: fix -->
