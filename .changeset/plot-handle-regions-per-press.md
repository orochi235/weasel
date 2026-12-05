---
'@weasel-js/plot': patch
---

Pointer moves over a chart with many draggable marks cost far less. Hit-testing reads the scene's world poses once per pass rather than once per handle, and a press is handed only the handles it lands in.

<!-- entry: perf -->
