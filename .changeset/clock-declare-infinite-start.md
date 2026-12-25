---
'@weasel-js/clock': patch
---

`ClockHandle.declare` refuses an endless run for a clock declared to start at `Infinity`, as it does for one that starts at its `'end'`, so a later `reset` no longer throws.

<!-- entry: fix -->
