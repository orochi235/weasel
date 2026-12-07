---
'@weasel-js/quantity': patch
---

`formatUnit` writes a large finite value at many places in exponent form, `1e+210px`, rather than `Infinitypx`.

<!-- entry: fix -->
