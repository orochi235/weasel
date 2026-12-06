---
'@weasel-js/labkit': patch
---

A slider drag that returns to its starting value takes back only its own undo step, never one a config-change handler recorded during it.

<!-- entry: fix -->
