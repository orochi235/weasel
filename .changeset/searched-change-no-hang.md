---
'@weasel-js/quantity': patch
---

`searchedChange`, and `nextChangeFor` on a display kind without its own `nextChange`, return for text that changes at the first step past zero, where they could loop forever.

<!-- entry: fix -->
