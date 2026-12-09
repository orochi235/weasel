---
'@weasel-js/core': patch
---

`loadScene` refuses a page run whose `pasteboard` is not a boolean with a `SnapshotShapeError`, rather than loading it as off.

<!-- entry: fix -->
