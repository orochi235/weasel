---
'@weasel-js/labkit': patch
---

A `<Stage>` or `<CanvasStack>` puts its touch policy on what it draws rather than on its whole element, so a control in its overlay, such as a range input or a nested camera that takes no touch, gets the browser's own touch handling.

<!-- entry: fix -->
