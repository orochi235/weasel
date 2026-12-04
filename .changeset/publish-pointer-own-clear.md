---
'@weasel-js/gestures': minor
'@weasel-js/core': patch
---

`HeldPointers` answers `has(pointerId)`. A surface publishing the pointer now publishes only its held pointer's moves outside it, not every other pointer's while one is held, and its teardown clears the pointer store only when the point there is still its own, so two surfaces with no view ids no longer clear each other's.

<!-- entry: rank=-5 fix -->
