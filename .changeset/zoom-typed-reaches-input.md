---
'@weasel-js/ui': patch
---

A zoom typed into `ZoomControl` reaches `onZoomInput` as well as `onZoomChange`, so a caller passing only `onZoomInput` follows it.

<!-- entry: fix -->
