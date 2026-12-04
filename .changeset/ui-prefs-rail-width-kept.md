---
'@weasel-js/ui': patch
---

`PrefsForm`'s resizable rail starts at a `railWidth` its owner keeps and reports each settled drag through `onRailWidthChange`, so the width can outlast a reload.

<!-- entry: fix -->
