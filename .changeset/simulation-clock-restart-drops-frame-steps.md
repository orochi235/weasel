---
'@weasel-js/simulation': patch
---

A simulation on a clock that `onTick` stops and restarts takes no more steps that frame, so the time `restart()` forgave is not stepped as well.

<!-- entry: fix -->
