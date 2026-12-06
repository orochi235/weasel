---
'@weasel-js/ui': minor
'@weasel-js/ui-canvas': patch
---

`SelectionPanel` marks a field of the variant a union draws on that field's own row, rather than the whole union.

`panelMarkedPaths` takes an optional fourth argument, a `PanelVariantAt` naming the variant a union draws at a path (null where the targets differ); without it a union is marked whole, as before.

<!-- entry: fix api -->
