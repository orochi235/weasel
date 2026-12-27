---
'@weasel-js/labkit': patch
---

The clock hooks no longer listen to a lab's clocks when given a `trialId` of `null`, or inside a trial, which settles its own clock.

<!-- entry: fix perf -->
