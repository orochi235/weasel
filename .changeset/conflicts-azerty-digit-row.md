---
'@weasel-js/routing': patch
---

Route conflict checks report a chord on a digit-row character, such as Ctrl+`&`, against the same chord on the digit an AZERTY keyboard types it with, as the matcher reads that press

<!-- entry: fix -->
