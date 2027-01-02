---
"@weasel-js/kernel3d": minor
---

Camera setters can acknowledge or decline a camera update.

Return the camera the viewport will show, or return false to keep its current camera. A setter that returns nothing can still publish its camera on a later render.

<!-- entry: rank=10 new api -->
