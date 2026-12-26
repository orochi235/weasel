---
'@weasel-js/svg': major
---

An even-odd marker drawing keeps its holes in SVG

A `<marker>` def was written without its drawing's fill rule, so an even-odd head's inner contour was filled under
SVG's default nonzero rule. The def's path now carries `fill-rule="evenodd"` where the drawing has it.

<!-- entry: fix visual -->
