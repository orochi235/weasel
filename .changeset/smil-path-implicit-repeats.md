---
'@weasel-js/svg': patch
---

A SMIL path morph interpolates two paths with the same commands when one repeats a command implicitly and the other writes it out, as in `L10 0 10 10` and `L20 0 L20 10`, rather than stepping between them.

<!-- entry: fix visual -->
