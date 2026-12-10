---
'@weasel-js/lottie': patch
---

`readLottie`'s `animatedTransforms` and `animatedShapes` name only nodes it returns, leaving out those of a shape group that draws nothing.

<!-- entry: fix -->
