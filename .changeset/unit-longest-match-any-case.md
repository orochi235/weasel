---
'@weasel-js/quantity': patch
---

`parseNumber` matches the longest unit name in any case before a shorter one in exact case, so `2Cm` reads as 2 centimeters rather than failing on `2C` meters.

<!-- entry: fix -->
