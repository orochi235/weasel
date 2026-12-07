---
'@weasel-js/labkit': minor
---

A `<CanvasStack>` or `<Orbit>` nested in a `<Stage>` keeps its gestures: a drag on the stage outside it pans the stage, not the nested camera. `<CameraScope own>` gives a camera with a dispatcher of its own a scope of its own inside another camera.

<!-- entry: fix api -->
