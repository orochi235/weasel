---
'@weasel-js/paint-kinds': patch
---

A gradient whose stop list starts with several stops at the same offset reports the color it paints there, the last of them, so switching it to another kind seeds that color.

<!-- entry: fix -->
