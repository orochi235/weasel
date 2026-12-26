---
'@weasel-js/audio': patch
---

A disposed `createTickTimer` books nothing, and runs no callback handed to it after `dispose`.

<!-- entry: fix -->
