---
'@weasel-js/svg': patch
---

`svgNeeds` and `warmSvg` include each text node's own face, unless it is a generic family such as `sans-serif`, so live text exported after warming sits on the same first baseline every time.

<!-- entry: fix -->
