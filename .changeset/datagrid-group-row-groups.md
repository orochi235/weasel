---
"@weasel-js/ui": major
---

A grouped `DataGrid` draws each group as a `<tbody>` of its own, keyed by the group, its heading `scope="rowgroup"`: rows and the fields in their cells stay mounted when groups trade places, assistive tech reads a heading as labeling its own rows, and a row id can no longer collide with a heading's key.

<!-- entry: breaking fix -->
