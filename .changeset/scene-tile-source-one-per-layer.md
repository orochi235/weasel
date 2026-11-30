---
'@weasel-js/core': patch
---

`createSceneTileSources` answers the same source each time a layer is asked for. Rebuilding a canvas's layers no longer leaves behind a damage queue that still collects every change.

<!-- entry: fix perf -->
