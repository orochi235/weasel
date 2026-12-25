---
"@weasel-js/editing": patch
---

A turned member's `minSize` in a shared resize holds only what the resize does to its own width and height, so a width floor no longer blocks shrinking its height.

<!-- entry: fix -->
