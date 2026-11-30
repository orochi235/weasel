---
'@weasel-js/core': patch
---

`createSceneTileSources` answers the same source each time a layer is asked for, so rebuilding a canvas's layers no longer leaves a damage queue behind that still collects every change.

<!-- entry: fix perf -->
