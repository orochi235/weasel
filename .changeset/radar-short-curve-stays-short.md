---
"@weasel-js/plot": major
---

Editing one value of a radar curve that stops short of the last axis no longer adds zero points on the axes it skipped; a value it skips is left missing and drawn as no point.

Adding, removing or moving an axis likewise leaves a short curve short, and the table shows its missing values as blank and lets a value be cleared.

`setRadarValue` and the axis edits now answer `NaN` for a skipped value where they answered 0; code that read a short curve's values as numbers checks for `NaN`.

<!-- entry: breaking fix data -->
