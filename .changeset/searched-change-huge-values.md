---
'@weasel-js/quantity': patch
---

`searchedChange`, and `nextChangeFor` on a display kind without its own `nextChange`, find a change near the top of the number range, where they answered the far end of the search or Infinity.

<!-- entry: fix -->
