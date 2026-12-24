---
'@weasel-js/core': patch
---

A pose move with `rewind` keeps its time scale when it turns around. `onDone` runs only on arrival, not when the move is played back to its start.

<!-- entry: fix -->
