---
'@weasel-js/lottie': patch
---

`readLottie` leaves out a layer or shape group under a scale of 0 that never moves, which lottie-web never shows, rather than handing the binder moving parts it cannot lower.

<!-- entry: fix -->
