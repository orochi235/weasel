---
'@weasel-js/svg': patch
---

The outermost `<svg>` in a parsed SVG turns about the center of its own box where it has no `transform-origin`. A percentage origin on it is of that box too.

<!-- entry: fix visual -->
