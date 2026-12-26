---
'@weasel-js/audio': major
---

`Scheduler.pending()` counts the events still waiting in the batch being fired, so a callback no longer sees zero while a sibling has yet to run.

<!-- entry: fix -->
