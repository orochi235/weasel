---
'@weasel-js/svg': patch
'@weasel-js/lottie': patch
---

CSS, SMIL, and Lottie export draw an animated trim through every turn of its easing: a brief linear() spike, a crossing just before a key, and an overshoot past the path's end.

<!-- entry: fix data -->
