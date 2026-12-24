---
"@weasel-js/quantity": patch
---

A fraction field counted in a constant rejects text on both sides of the constant, such as `π-2` or `1π.5`, instead of joining it into one coefficient.

<!-- entry: fix -->
