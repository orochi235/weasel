---
'@weasel-js/ui': patch
---

A Timeline key editor's `commit` or `setEasing` called late lands on the current tracks, and does nothing once the timeline is held or its key has changed.

<!-- entry: rank=-10 fix -->
