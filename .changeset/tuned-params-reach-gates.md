---
'@weasel-js/routing': minor
'@weasel-js/ui': patch
---

A button, a palette row, and a menu row are enabled exactly when triggering the action would run it

That takes in the `world` and `viewId` a tuning supplies. An action's `eligible` rule is now asked about the view a tuning names, by `trigger`, `begin`, and `preview` too. `enabledFor` and `eligibleViewFor` are exported for chrome that asks the same questions of its own.

<!-- entry: fix api -->
