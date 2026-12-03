---
'@weasel-js/audio': patch
---

A stream's rate is now clamped to 1/16–16, so a rate outside it no longer makes the element throw at start or from `setRate`.

<!-- entry: fix -->
