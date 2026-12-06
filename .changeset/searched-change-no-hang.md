---
'@weasel-js/quantity': patch
---

`searchedChange` returns for text that changes at the first step past zero, where it could loop forever. So does `nextChangeFor` on a display kind without its own `nextChange`.

<!-- entry: fix -->
