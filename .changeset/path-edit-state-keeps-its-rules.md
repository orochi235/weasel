---
'@weasel-js/core': patch
---

Path edit's anchor selection, selected mark and marquee stay with the path they were made on, and a mark and anchors are never selected at once

A host switching the edited path by itself no longer carries the old path's anchors over, reopening a path with anchors drops a selected mark, and removing an extension drops its mark.

<!-- entry: fix -->
