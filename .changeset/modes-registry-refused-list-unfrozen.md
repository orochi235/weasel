---
'@weasel-js/modes': patch
---

`createModeRegistry` leaves a mode list it refuses unfrozen, so the caller can correct it and try again.

<!-- entry: fix -->
