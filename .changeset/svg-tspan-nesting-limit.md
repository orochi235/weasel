---
'@weasel-js/svg': patch
---

`parseSvg` leaves tspans nested past `NESTING_LIMIT` undrawn, with a warning, as it does other elements.

<!-- entry: fix -->
