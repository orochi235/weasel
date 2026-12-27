---
'@weasel-js/svg': patch
---

`specificity` counts the type before a column combinator, so `col||td` weighs `[0, 0, 2]`.

<!-- entry: fix -->
