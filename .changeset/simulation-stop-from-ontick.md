---
'@weasel-js/simulation': patch
---

`stop()` called from `onTick` ends a simulation's frame loop, where it used to run on until the simulation settled.

<!-- entry: fix -->
