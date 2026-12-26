---
'@weasel-js/labkit': patch
---

A config write holding `AUTO` where nothing can be auto leaves that spot as it was: a list entry or absent field stays out, and an auto object written only such sentinels stays auto.

An object field written beside such a sentinel pins its object with the field at the value it showed.

<!-- entry: fix -->
