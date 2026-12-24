---
'@weasel-js/devtools': patch
---

A devtools root lets go of its source once its last listener leaves, even when the source publishes, or throws, while being subscribed to.

<!-- entry: fix -->
