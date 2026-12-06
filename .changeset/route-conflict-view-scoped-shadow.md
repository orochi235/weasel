---
'@weasel-js/routing': patch
---

The route-conflict check no longer says a hotkey action shadows a binding that names the view it is live in, which outranks the action there, nor an action whose `views` is empty.

<!-- entry: fix -->
