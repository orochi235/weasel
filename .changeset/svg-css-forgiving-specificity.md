---
'@weasel-js/svg': patch
---

A branch of an imported `:is()` selector that the parser drops adds nothing to the rule's specificity, so `:is(rect, #x:unknown)` weighs as `rect`.

<!-- entry: fix visual -->
