---
'@weasel-js/routing': patch
---

A view removed while its gesture is still running asks for a redraw when that gesture ends, so its marquee or lasso overlay clears from the screen.

<!-- entry: fix -->
