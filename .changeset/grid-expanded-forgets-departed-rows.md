---
'@weasel-js/ui': patch
---

An uncontrolled `DataGrid` forgets a row's expanded state once the row leaves `rows`. A row returning under the same id starts closed.

<!-- entry: fix -->
