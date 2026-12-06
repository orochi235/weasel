---
'@weasel-js/replay': patch
---

A recording session's teardown from an earlier `attach` does nothing once a later `attach` has replaced it, so it no longer drops the newer attachment's recording.

<!-- entry: fix -->
