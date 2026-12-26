---
'@weasel-js/core': patch
---

A gesture's ghost, its in-flight bounds and path edit read a handle's `previewPose` and `previewData` only for the ids that handle previews, so one handle no longer moves a node another previews

<!-- entry: fix -->
