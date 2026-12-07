---
'@weasel-js/svg': patch
---

`svgNeeds` and `warmSvg` include each text node's own face, so live text exported after warming sits on the same first baseline every time.

<!-- entry: fix -->
