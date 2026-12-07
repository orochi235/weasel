---
'@weasel-js/labkit': patch
---

A `<CanvasStack>` inside a `<Stage>` redraws its canvases sharp at the stage's new zoom. A page that changes any other ancestor transform says so with a window `resize` event.

<!-- entry: fix visual -->
