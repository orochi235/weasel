---
'@weasel-js/routing': patch
---

Looking up an action's shortcuts no longer evaluates the params of its pointer bindings, so a params function that needs a pointer cannot throw out of a menu or palette.

<!-- entry: fix -->
