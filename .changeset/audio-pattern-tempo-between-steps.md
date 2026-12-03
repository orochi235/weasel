---
'@weasel-js/audio': patch
---

A pattern player's `setTempo` called between steps starts the next step where the last one ends, at the length its notes were gated to, then plays on at the new tempo.

<!-- entry: fix -->
