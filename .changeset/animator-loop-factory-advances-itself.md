---
'@weasel-js/animator': patch
---

Canceling or pausing a loop reaches the pass in flight even when its factory called `next` before returning.

<!-- entry: rank=-5 fix -->
