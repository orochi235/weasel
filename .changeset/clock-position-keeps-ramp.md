---
'@weasel-js/clock': minor
---

A clock recorded partway through a `ramp` reopens with the ramp still carrying its rate to the target, instead of holding the rate it had reached.

`ClockPosition` gains `ramp`, and `Clock` gains `heading`, the ramp in flight: the rate it heads to and the real ms left, or null.

<!-- entry: fix api data -->
