---
'@weasel-js/svg': patch
'@weasel-js/lottie': patch
---

Exporting an imported endless accumulating SMIL animation no longer runs out of memory: SMIL and Lottie write more than 5,000 steps as a linear tween, with a warning, and CSS keeps them as steps.

<!-- entry: fix data -->
