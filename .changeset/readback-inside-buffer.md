---
'@weasel-js/core': patch
---

`regionOnCanvas` never answers a rect past the canvas's buffer, and answers `null` for a region that covers none of it.

<!-- entry: fix -->
