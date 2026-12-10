---
'@weasel-js/lottie': patch
---

`writeLottie` warns through `onWarn` where a stroke's `{ px }` width, which holds on screen, is written as a Lottie width, which scales with the animation.

<!-- entry: fix -->
