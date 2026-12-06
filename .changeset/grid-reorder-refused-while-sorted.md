---
'@weasel-js/ui': patch
---

A reorderable `DataGrid` refuses drag and Alt+arrow moves while a column sorts it, its handles saying to clear the sort, rather than reporting a move that snaps back.

<!-- entry: fix behavior -->
