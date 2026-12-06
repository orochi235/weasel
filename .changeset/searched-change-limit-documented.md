---
'@weasel-js/quantity': patch
---

The reference for `searchedChange`, `nextChangeFor`, and `DisplayKind.nextChange` says the search finds only a change that holds, so a display kind whose text can return to an earlier text should give its own `nextChange`.

<!-- entry: fix -->
