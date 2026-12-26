---
'@weasel-js/history': patch
---

Replay memory in a coalesced entry follows each edit when several edits share a coalesce key and a later batch lists them in another order

Ops under one key are paired by the op's name and the ids it touches before their order, and memory is handed over only where that pairing is sure.

<!-- entry: fix -->
