---
"@weasel-js/renderer": patch
"@weasel-js/paint": patch
"@weasel-js/core": patch
---

Baking a gradient's color ramp, and looking up one already baked, cost less CPU time.

An OKLCH ramp bakes 17 to 30% faster, and a lookup takes 17 to 46% less time. A whole frame of many gradients measures the same as before.

<!-- entry: perf -->
