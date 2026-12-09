---
'@weasel-js/svg': patch
---

SVG import honors `clip-path: inherit`, clipping the element by its parent's clip reference in its own user space, and `@supports (clip-path: inherit)` holds.

<!-- entry: fix visual -->
