---
'@weasel-js/ui': patch
---

A `UnitField` with `onOffset` commits nothing for an offset it cannot use, such as `+=∞`, rather than jumping to its maximum

<!-- entry: fix -->
