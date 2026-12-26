---
'@weasel-js/audio': patch
---

An insert slot frees, unwires and releases the same input and output nodes it took when the effect was added, even if the effect object is changed afterward.

<!-- entry: fix -->
