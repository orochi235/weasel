---
"@weasel-js/renderer": patch
---

The WebGL test recorder keeps a constant cost per frame, however many uploads were written over undrawn.

<!-- entry: perf fix -->
