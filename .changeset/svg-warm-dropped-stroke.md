---
'@weasel-js/svg': patch
---

`svgNeeds` and `warmSvg` skip the paint of a stroke the export drops, such as one whose dash has a non-finite entry, so its loader cannot fail the warm.

<!-- entry: fix -->
