---
'@weasel-js/routing': patch
---

Canceling every gesture ends each one even when an ongoing handle's unsubscribe throws; the throw is logged.

<!-- entry: fix -->
