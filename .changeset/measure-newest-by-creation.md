---
'@weasel-js/measure': patch
---

With none picked, the readout and Delete act on the measurement drawn last, however the measurements are restacked

A drawn measurement's `data` gains an optional `created` number, counting up over its layer. Measurements saved without one count as older than any with it.

<!-- entry: fix data -->
