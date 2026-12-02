---
'@weasel-js/audio': patch
---

A gain, rate, detune or pan past float32 range throws a `RangeError` at the call and is not kept, rather than throwing from the `AudioParam` after canceling a ramp in flight.

<!-- entry: fix -->
