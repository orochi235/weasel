---
'@weasel-js/ui': patch
---

A preferences form removes the document listeners a press added when it unmounts, or when the next press begins, even where that press never saw its pointer released.

<!-- entry: fix -->
