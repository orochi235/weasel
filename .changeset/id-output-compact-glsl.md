---
'@weasel-js/renderer': patch
---

A custom fragment shader writes ids when its color output shares a line with another statement. So does one with a helper's `out` parameter on a line of its own.

<!-- entry: fix -->
