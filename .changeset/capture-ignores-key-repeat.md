---
'@weasel-js/routing': patch
---

`captureGesture` and `captureKey` wait past the autorepeat of a key held down before capture began, so holding Enter on a "Record" button no longer records Enter.

<!-- entry: rank=0 fix -->
