---
'@weasel-js/svg': minor
---

`parseSvg` places a CSS animation's `transform-origin` in the box its `transform-box` names, percentages and keywords included.

`fill-box`, `stroke-box` and `view-box` are read, and `content-box` and `border-box` as an SVG element reads them. Scales and skews turn about the origin as rotations do.

<!-- entry: new -->
