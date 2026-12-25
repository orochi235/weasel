---
"@weasel-js/diagram": patch
---

A live audio runner whose consumer has called `drawn(undefined)` keeps only its newest frame's preview bitmaps open, rather than every frame drawn until it attaches again.

<!-- entry: fix -->
