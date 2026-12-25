---
'@weasel-js/labkit': patch
---

A trial whose state a replaced instrument definition cannot read keeps its stored record untouched until a later definition reads it, a reset or snapshot replaces it, or another tab writes it.

Until then its edits are not saved and `saveSnapshot` refuses it with a warning; each later definition is tried against the state's original form.

<!-- entry: fix data -->
