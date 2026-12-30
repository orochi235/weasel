---
'@weasel-js/plot': minor
'@weasel-js/ui-canvas': patch
---

Clearing a timeline event removes its row and preserves the identities of the remaining rows.

A plot column’s `takesRowOut` can be a predicate of the edited data, scope, row, and value.

<!-- entry: rank=40 fix api -->
