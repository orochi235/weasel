---
'@weasel-js/select': patch
---

`outermost` throws a `RangeError` when `parentOf` has a cycle through selected ids, rather than dropping them all from the selection.

<!-- entry: fix -->
