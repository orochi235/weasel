---
'@weasel-js/quantity': patch
---

The `searchedChange` and `nextChangeFor` reference says the search misses text that changes and changes back. A display kind whose text can return to an earlier text should give its own `nextChange`.

<!-- entry: fix -->
