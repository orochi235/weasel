---
'@weasel-js/ui': patch
---

A fit scope publishes its shared scale rounded down rather than to the nearest thousandth, so a tightly fitted label no longer prints a fraction of a pixel too wide, and never below `scale.min`.

<!-- entry: fix -->
