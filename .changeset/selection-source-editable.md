---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

A selection source can be told which targets an edit reaches, and offers a reset over those alone.

`createSelectionSource({ editable })` reads each reachable target's value at a path (default: `read`). `panelSource`
and `PanelCellScope` take `editable` records (default: `records`), and a leaf's context carries `eachEditable`,
parallel to `each`, which an object leaf's resettable section reads.

<!-- entry: api -->
