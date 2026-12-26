---
'@weasel-js/audio': patch
---

A score start that throws, or does nothing on a disposed engine, leaves `state()` on the last bar booked.

<!-- entry: fix -->
