---
'@weasel-js/prefs-schema': patch
---

`prefDisplayBounds` rounds a bound inward however little it passes a shown place, so a stored minimum of 1.0000000001 shown with no decimals is 2, never a value below the leaf's minimum.

<!-- entry: fix -->
