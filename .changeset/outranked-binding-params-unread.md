---
'@weasel-js/routing': patch
---

A binding outranked by one that already fired no longer has its params thunk called, so a thunk reading state the winner changed cannot throw out of dispatch.

<!-- entry: fix -->
