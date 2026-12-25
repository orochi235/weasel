---
'@weasel-js/clock': patch
---

`ClockHandle.runTo` to a time the clock has already reached counts the next real sync from nothing, as a run that moves the clock does.

<!-- entry: fix -->
