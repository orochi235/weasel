---
'@weasel-js/labkit': patch
---

A Live render source ignores updates and detaches from a lens handle that was already detached, so a late update can no longer bring a slot's content back or overwrite the lens that holds the slot now.

<!-- entry: fix -->
