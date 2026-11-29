---
'@weasel-js/routing': patch
---

Looking up an action's shortcuts no longer runs the params function of its pointer bindings, which could throw.

<!-- entry: fix -->
