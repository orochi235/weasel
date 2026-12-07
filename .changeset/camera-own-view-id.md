---
'@weasel-js/labkit': minor
---

A second `<Stage>` or `<CanvasStack>` under one pointer store draws the linked crosshair while the pointer is over the first. Each camera publishes its pointer under a view id of its own, `CameraContextValue.viewId`, which starts with `STAGE_VIEW_ID`; unmounting one no longer clears another's pointer.

<!-- entry: fix api -->
