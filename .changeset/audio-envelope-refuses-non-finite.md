---
"@weasel-js/audio": patch
---

`resolveEnvelope` throws a `RangeError` on a time or sustain that is not finite, rather than returning `NaN` that every level read from it carried, and `envelopePoints` throws one on a gate below zero or not finite, rather than returning breakpoints that run backward in time.

<!-- entry: rank=-5 fix -->
