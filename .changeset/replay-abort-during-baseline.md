---
'@weasel-js/replay': patch
---

`replayRecording` ends as soon as its `signal` aborts while an async `beforeFirstEvent` is still running, rather than waiting for it to finish.

<!-- entry: fix -->
