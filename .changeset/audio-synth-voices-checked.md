---
"@weasel-js/audio": patch
---

`createAudioEngine` throws a `RangeError` on a `synthVoices` other than `'nodes'` or `'worklet'`, as it does for an unknown `steal`, rather than playing every synth voice on nodes.

<!-- entry: rank=-5 fix -->
