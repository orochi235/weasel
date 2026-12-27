---
"@weasel-js/diagram": patch
---

`commitSequence` leaves a sequence as it stands, rather than throwing, when the edit would remove a part a locked node depends on.

<!-- entry: fix -->
