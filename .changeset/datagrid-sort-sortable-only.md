---
'@weasel-js/ui': patch
---

A `DataGrid` sorts only by a column that sorts: a `defaultSort` naming a `sortable: false` column, or a sorted column that turns `sortable: false`, leaves the rows in input order with no arrow.

<!-- entry: fix behavior -->
