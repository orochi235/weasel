---
'@weasel-js/ui': patch
---

A reorderable `DataGrid` refuses moves while a column sorts it. Its handles say to clear the sort, rather than report a move that snaps back.

<!-- entry: fix behavior -->
