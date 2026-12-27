---
'@weasel-js/svg': patch
---

`parseSvg` follows `inherit`, `initial`, and `unset` in CSS animations, transforms, and geometry. Keyframes take them too, and a `transform-origin` it cannot read no longer stops a percentage translation.

<!-- entry: fix visual -->
