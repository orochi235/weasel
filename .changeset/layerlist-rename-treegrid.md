---
'@weasel-js/ui': patch
---

A `LayerList` with `onRename` is a treegrid even with no toggles, so its rename field sits in a gridcell rather than inside a treeitem.

Tests or styles that look for `role="tree"` or `treeitem` in a list that renames find `treegrid` and `row` instead.

<!-- entry: fix behavior -->
