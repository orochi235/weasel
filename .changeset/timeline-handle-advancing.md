---
'@weasel-js/animator': minor
---

A timeline handle says whether its playhead is moving on its own, with `advancing()`.

It reads false while the timeline is paused, canceled, held at a zero rate, or stopped at the end it plays toward, including after a loop is turned on once the last pass ended. Code that implements `TimelineHandle` itself needs to add it.

<!-- entry: api -->
