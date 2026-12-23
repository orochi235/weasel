---
'@weasel-js/ui': minor
'@weasel-js/labkit': patch
---

A lab panel's paired row draws no alert when its cells' `errors` are `false` or empty.

`slotShows(node)`, exported from `@weasel-js/ui/components/Field`, says whether React draws anything for a node, and is what every settings row now asks of its `error`.

<!-- entry: fix api -->
