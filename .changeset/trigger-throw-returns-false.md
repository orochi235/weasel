---
'@weasel-js/routing': patch
---

`ActionsRegistry.trigger` returns `false` when the action's run throws, so a menu or palette no longer reports a failed command as done.

<!-- entry: fix -->
