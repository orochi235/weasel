---
'@weasel-js/routing': patch
---

`captureGesture` on an element in an iframe or a popout window captures the pointer, so a drag released outside that window still settles

<!-- entry: fix -->
