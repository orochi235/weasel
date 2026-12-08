---
'@weasel-js/quantity': patch
---

`parseNumber` and unit conversions accept a unit's catalog name wherever the unit is accepted, so `2foot` reads as `2ft` does.

<!-- entry: fix -->
