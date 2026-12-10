---
'@weasel-js/ui': patch
---

`domButton.draw` and `domItemList.draw` hand the target's ref the element they draw even when the props they draw from carry a ref of their own.

<!-- entry: fix -->
