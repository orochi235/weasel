---
'@weasel-js/ui': patch
---

A `DataGrid` that turns disabled or read-only while a row is being dragged drops the row back where it was, rather than calling `onReorder` on release.

<!-- entry: fix -->
