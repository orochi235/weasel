---
'@weasel-js/labkit': patch
'@weasel-js/kernel3d': patch
---

An `<Orbit>` with no `home`, or whose `home` answers `null`, leaves a double click to the page instead of taking it. A `camera3d` dep's `home` may answer `null`, and `camera.home` then does nothing.

<!-- entry: fix -->
