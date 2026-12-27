---
'@weasel-js/svg': patch
---

`@media` and `@container` queries in an SVG take `calc()`, `min()`, `max()`, and `clamp()` as values, such as `(min-width: calc(40em + 100px))`.

<!-- entry: fix -->
