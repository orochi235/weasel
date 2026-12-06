---
'@weasel-js/prefs': patch
'@weasel-js/ui': minor
'@weasel-js/ui-canvas': patch
---

A selection source's `update` hands its function each selected object's own fields beside the leaf, as a values source's does.

`SelectionSourceInput.write` and `LeafWrites`' `commit` and `draft` now take `next(prev, siblings)`, typed as the new `LeafNext` export of `@weasel-js/ui/components/PanelCells`; a `next` taking only `prev` still fits.

<!-- entry: fix api -->
