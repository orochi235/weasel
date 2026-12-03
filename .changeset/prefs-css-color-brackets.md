---
'@weasel-js/prefs': patch
---

`prefsCss` leaves out a color whose `(` or `[` does not close, such as half-typed `rgb(255, 0, 0`, which carried the rest of the sheet into its value.

<!-- entry: fix -->
