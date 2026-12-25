---
'@weasel-js/core': patch
'@weasel-js/guides': patch
---

Rotation, alignment and spacing snap targets follow what the view draws each frame when its draw record keeps no generation

A source keying on `SnapDetail.drawnGeneration` compares it with `===`: it is `NaN` where the record cannot say.

<!-- entry: fix -->
