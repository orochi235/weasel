---
'@weasel-js/core': major
---

A flick released right after a move that arrived late, under load, still coasts, and `momentum` refuses a `velocitySampleMs` that is not a positive number

`momentum` measures the release through `createVelocityTracker`, so a lone sample in the window counts from the sample before it. A `velocitySampleMs` of 0, a negative number, or `NaN` now throws a `RangeError` where it used to throw nothing.

<!-- entry: breaking fix -->
