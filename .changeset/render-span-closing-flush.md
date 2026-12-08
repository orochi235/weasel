---
'@weasel-js/renderer': patch
---

`lastFrameStats()` counts the frame's closing draw toward the span holding the last command, not an empty span after it.

<!-- entry: fix -->
