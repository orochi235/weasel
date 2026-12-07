---
'@weasel-js/ui': patch
---

A callback `ref` passed to `ActionButton` is detached through the cleanup it returns, so whatever it set up on the element is torn down on unmount.

<!-- entry: fix -->
