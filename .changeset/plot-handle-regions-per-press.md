---
'@weasel-js/plot': patch
---

Hit-testing a plot's drag handles reads the scene's world poses once per pass rather than once per handle, and a press is handed only the handles it lands in, so pointer moves over a chart with many marks stay cheap.

<!-- entry: perf -->
