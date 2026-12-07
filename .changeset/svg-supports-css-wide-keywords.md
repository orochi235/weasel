---
'@weasel-js/svg': patch
---

`@supports` in an SVG stylesheet answers true for `initial` and `unset` on every property, and for `vector-effect: inherit`, which `parseSvg` applies.

<!-- entry: fix -->
