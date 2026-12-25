---
'@weasel-js/audio': patch
---

A delay refuses a feedback so close to ±1 that its float32 param would hold exactly ±1 and repeat forever, as it refuses ±1 itself.

<!-- entry: fix -->
