---
"@weasel-js/renderer": patch
---

SVG export writes a mesh gradient whose `interpolate` names no blend space in OKLab, the space it draws in.

<!-- entry: fix data -->
