---
'@weasel-js/audio': patch
---

A bus whose voice worklet fails plays its synth voices on nodes from then on, where it went silent and kept accepting voices that never ended.

A voice it was playing ends with `onDone`; one still waiting to start drops as `'failed'`.

<!-- entry: fix -->
