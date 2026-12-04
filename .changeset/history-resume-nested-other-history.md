---
'@weasel-js/history': patch
---

`resumeJournal` now refuses a nested journal when called on a history its enclosing journals were not opened on, as it already did for a journal opened directly on another history.

<!-- entry: fix -->
