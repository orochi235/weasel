---
"@weasel-js/quantity": patch
---

Scientific fields read a mantissa that ends in its decimal mark, so `1. × 10³` is 1000, as `1.e3` is.

<!-- entry: fix -->
