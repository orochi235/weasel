---
'@weasel-js/replay': minor
---

A recording session runs what its host's `restore` returns once the replay ends, finished, stopped, or failed, so a host can put the app back as it was before Play.

`RecordingHost.restore` may now return a function; returning nothing behaves as before.

<!-- entry: api -->
