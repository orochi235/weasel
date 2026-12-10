---
'@weasel-js/modes': patch
---

Discarding a soft mode also takes back the edits a capped history evicted. With `journalSoftModes` off and a `historyLimit` the mode's edits outran, those are taken back by one undo entry labeled "Discard", so the document returns to where it stood when the mode opened.

<!-- entry: fix -->
