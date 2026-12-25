---
"@weasel-js/plot": patch
---

Editing one value of a radar curve that stops short of the last axis no longer adds zero points on the axes it skipped; a value it skips is left missing and drawn as no point.

Adding, removing or moving an axis likewise leaves a short curve short, and the table shows its missing values as blank and lets a value be cleared.

<!-- entry: fix data -->
