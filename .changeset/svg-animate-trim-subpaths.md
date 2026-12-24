---
'@weasel-js/svg': patch
---

The animated SVG writers skip a trim, with a warning, on a path with several subpaths to draw, where SVG would start its dash again on each.

<!-- entry: fix -->
