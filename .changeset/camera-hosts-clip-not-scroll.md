---
'@weasel-js/labkit': patch
---

Focusing a control past the edge of a `<Stage>`, `<CanvasStack>`, or `<Orbit>` no longer scrolls its content out from under the camera: the viewport clips without being a scroll container.

<!-- entry: fix -->
