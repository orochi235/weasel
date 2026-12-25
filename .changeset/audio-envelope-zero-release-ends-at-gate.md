---
'@weasel-js/audio': patch
---

`envelopeLevel` reads 0 at the gate of an envelope with no release, where `envelopePoints` and the voices already end at zero.

<!-- entry: fix -->
