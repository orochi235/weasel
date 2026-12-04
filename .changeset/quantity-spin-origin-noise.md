---
'@weasel-js/quantity': patch
---

`snapToStep` counts from 0 when its origin is an infinite bound rather than returning NaN, and `spinKey` steps a value carrying float noise (`0.1 + 0.2`) onto the step grid and adds a step finer than twenty places rather than rounding the sum to 0.

<!-- entry: rank=-5 fix -->
