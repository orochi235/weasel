---
'@weasel-js/ui': patch
---

`ToolPalette` keeps its development warnings about stacked ids no tool has per palette, so the ids it warned of are released when it unmounts.

<!-- entry: fix -->
