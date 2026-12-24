---
"@weasel-js/paint": patch
"@weasel-js/ui": patch
---

A gradient's paint preview and a slider's gradient track keep a hard color change at 0% or 100% hard.

`rampSamples` and `sampledCssStops` now read a break at either end from both sides, as they do one inside the ramp.

<!-- entry: fix visual -->
