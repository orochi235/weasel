---
'@weasel-js/svg': patch
---

An imported SVG gives an `:is()` selector no specificity from a branch naming a pseudo-element, which CSS drops.

<!-- entry: fix -->
