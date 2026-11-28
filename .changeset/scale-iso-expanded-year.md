---
'@weasel-js/scale': patch
---

`formatInstant` and a time scale's labels write a year past 9999 as ISO 8601's signed six-digit year, `+012000`, which `Date.parse` reads back.

<!-- entry: fix -->
