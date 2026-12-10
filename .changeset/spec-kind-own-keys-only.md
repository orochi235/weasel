---
'@weasel-js/gestures': patch
---

`routeGestureForSpecKind` answers `undefined` for a kind read from stored JSON that names an object property, such as `constructor`, rather than a function.

<!-- entry: fix -->
