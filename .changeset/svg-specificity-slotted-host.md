---
'@weasel-js/svg': patch
---

`specificity` counts the argument of `::slotted()`, `:host()`, and `:host-context()`, so `::slotted(.active)` weighs `[0, 1, 1]`.

<!-- entry: fix -->
