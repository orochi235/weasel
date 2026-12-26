---
"@weasel-js/ui": major
---

A `DataGrid`'s drag ghost is a static copy of the dragged rows as drawn rather than a second rendering of their cells: a cell's component no longer mounts twice, the copy adds no duplicate `id` or radio `name`, it carries the caller's `rowClassName`, and its column widths follow the grid when the table reflows or a column is added mid-drag.

<!-- entry: breaking fix -->
