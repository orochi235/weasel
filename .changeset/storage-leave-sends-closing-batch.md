---
'@weasel-js/storage': patch
---

A record cache closing while an earlier write is on its way sends its last writes at once when the page goes away, rather than losing them with the page.

<!-- entry: fix -->
