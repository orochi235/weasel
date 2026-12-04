---
'@weasel-js/animator': patch
---

`createElementTarget` now throws a `RangeError` for a `sampleRate` that is not a positive finite number, instead of handing the compositor a run of no keyframes.

<!-- entry: rank=-5 fix -->
