---
'@weasel-js/labkit': patch
---

A trial's `setZoom` ignores a NaN zoom, as an empty custom zoom field parses to, rather than sending the camera to its smallest zoom.

<!-- entry: fix -->
