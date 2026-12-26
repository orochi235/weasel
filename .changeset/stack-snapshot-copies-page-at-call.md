---
'@weasel-js/core': patch
---

A worker canvas's snapshot shows the page's own layers (a selection outline, an overlay) as they were when it was asked for, so they line up with the worker's scene, where a pan while the worker was busy got the moved overlay into the image.

<!-- entry: fix visual -->
