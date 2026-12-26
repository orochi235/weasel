---
'@weasel-js/svg': patch
---

An imported SVG's `@supports selector(…)` reads a comment in its selector as a style rule does, so `selector(rect./**/active)` holds.

<!-- entry: fix -->
