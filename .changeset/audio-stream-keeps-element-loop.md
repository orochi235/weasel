---
'@weasel-js/audio': patch
---

`engine.stream` called without `loop` now leaves the element's own `loop` setting as it is, rather than turning looping off.

<!-- entry: fix -->
