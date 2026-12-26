---
'@weasel-js/audio': major
---

`playNote` and `playNoise` options refuse a `loop` field, and `playNote` a `rate` field, at compile time instead of ignoring them.

Spreading a `PlayOptions` object (whose `loop` or `rate` the synth voice never read) into either call stops compiling; spread a preset typed without those fields.

<!-- entry: breaking fix -->
