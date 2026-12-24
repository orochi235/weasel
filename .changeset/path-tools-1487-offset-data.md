---
"@weasel-js/core": patch
"@weasel-js/path-tools": patch
---

Offset Path gives its new outline no per-anchor widths or colors, in the preview and the committed path alike.

A `createLivePathEditAction` spec with no `anchorData`, whose `edit` answers a bare path, previews none either; `pathCopy` without `origins` copies none.

<!-- entry: fix -->
