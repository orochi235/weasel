---
"@weasel-js/ui": major
---

A `DataGrid` row leaves a click or Enter/Space whose default a cell's own handler prevented alone: it neither calls `onRowClick` nor toggles under `pressExpands`.

<!-- entry: breaking fix -->
