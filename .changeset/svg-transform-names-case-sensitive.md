---
'@weasel-js/svg': patch
---

SVG import ignores a `transform` whose function name is miscapitalized (`Scale(2)`), with a warning, as browsers do.

<!-- entry: fix -->
