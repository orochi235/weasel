---
'@weasel-js/svg': patch
---

An exported see-through stroke drawn in parts, such as markers on several subpaths or a trim, no longer darkens where its parts overlap.

`serializeSvg` writes it as its outline, as the canvas draws it; an opaque stroke, or one SVG draws in one element, stays a native stroke.

<!-- entry: fix visual data -->
