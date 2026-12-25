---
'@weasel-js/quantity': patch
---

Compound amounts read every term as a lone number reads: `2m2 1 300cm2` in `fr-FR`, `2m23cm2` with `m2` and `cm2`, and `1e3mm 5cm` all parse.

A unit name that ends in a digit gives that digit back when the longer number would leave no unit before it.

<!-- entry: fix -->
