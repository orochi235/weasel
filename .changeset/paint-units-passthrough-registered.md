---
'@weasel-js/renderer': patch
---

`paintToBoundsUnits` and `paintToLocalUnits` return a registered paint kind's fill untouched when it is already in the target units

A kind's `toBoundsUnits` and `toLocalUnits` are no longer called for such a fill, as was already so for built-in paints.

<!-- entry: fix -->
