---
"@weasel-js/core": patch
---

`scene.history.openJournals()` keeps a journal the active-journal accessor answered while it is suspended, so `loadState` refuses until it closes.

<!-- entry: fix -->
