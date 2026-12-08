---
'@weasel-js/path-tools': patch
---

A path-edit host clears its anchor selection when `setEditingId` opens a different path, so a panel such as the fillet controls never reads one path's selected anchors on another.

<!-- entry: fix -->
