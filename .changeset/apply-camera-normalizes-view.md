---
'@weasel-js/labkit': patch
---

`applyCamera` draws a view with an unusable zoom or pan as `labScreenToWorld` reads it, so a saved zoom of 0 no longer collapses the drawing while picking still works.

<!-- entry: fix -->
