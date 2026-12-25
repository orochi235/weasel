---
'@weasel-js/ui-input': minor
'@weasel-js/ui': patch
---

Down then Up in a roving grid comes back to the item it left, even across a stretched or offset last row, in `useRovingTabIndex` grids and `SwatchGrid`.

`rovingGridTarget` takes an optional sixth argument, `column`, and `tileKey` an optional `column` option: the `ColumnSpan` a run of Up and Down presses started from, read with the new `gridColumn` or `tileColumn`. A caller keeps it across consecutive Up and Down presses and drops it on Left, Right, Home, or End, when focus arrives any other way, and when the items or columns change. Left out, Up and Down measure from the current item's own span as before.

<!-- entry: fix api -->
