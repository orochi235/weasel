---
'@weasel-js/paint': patch
---

`parsesAsColor` turns away every CSS substitution function in any case, `VAR(--brand)` and `env(x)` included, not only a lowercase `var()`.

<!-- entry: fix -->
