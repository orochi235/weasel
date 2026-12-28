---
'@weasel-js/diagram': patch
---

`DiagramView` and `EffectChart` open at a `minScale` above 1 when no `maxScale` is given, instead of stopping at 100%.

<!-- entry: fix visual -->
