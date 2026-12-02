---
'@weasel-js/audio': patch
---

`patternVoicePeaks` throws a `RangeError` on a `lookahead` that is negative or not finite, as the engine does, rather than reporting a wrong peak.

<!-- entry: fix -->
