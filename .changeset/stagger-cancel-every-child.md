---
'@weasel-js/animator': patch
---

Canceling a stagger cancels every item it started even when one item's cancel throws; the throw still reaches the caller.

<!-- entry: fix -->
