---
'@weasel-js/quantity': patch
---

`snapToStep` leaves a finite value as it is where counting its steps would overflow, so `snapToStep(1e308, 0.1)` is `1e308` rather than `Infinity`.

<!-- entry: fix -->
