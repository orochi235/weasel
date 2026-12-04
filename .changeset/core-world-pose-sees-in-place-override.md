---
'@weasel-js/core': patch
---

A scene adapter's world poses follow a pose override changed in place once `overrides.commit()` runs, for the overridden node and its children, rather than keeping the place the override had before.

<!-- entry: fix -->
