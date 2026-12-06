---
'@weasel-js/ui': patch
---

An uncontrolled `DataGrid` forgets a row's expanded state once the row leaves `rows`, so a row that returns under the same id starts closed and `onExpandedChange` reports only rows still shown.

<!-- entry: fix -->
