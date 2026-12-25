---
'@weasel-js/labkit': patch
---

A camera that takes a one-finger drag but no touch pinch leaves two-finger pinch-zoom to the page.

Its element's `data-lk-touch` reads `pinch` there, which the camera stylesheet maps to `touch-action: pinch-zoom`.

<!-- entry: fix behavior -->
