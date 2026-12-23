---
'@weasel-js/routing': minor
'@weasel-js/ui': patch
---

An action's `eligible` rule reads the view a `trigger`, `preview`, `begin`, or menu row names in its params as `RuleCtx.viewId`.

`eligibleNow`, `ActionScope.eligibleNow`, and `MenuSources.eligible` take that view as an optional last argument.

<!-- entry: fix api -->
