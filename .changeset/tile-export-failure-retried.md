---
"@weasel-js/renderer": patch
---

A pattern tile whose bitmap the browser could not export, as under memory pressure, is tried again later rather than throwing from the paint; `createTilePattern` answers `null` for one.

<!-- entry: fix -->
