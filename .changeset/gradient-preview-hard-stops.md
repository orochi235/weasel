---
'@weasel-js/paint': patch
---

A gradient preview from `paintPreviewCss` keeps a hard color transition sharp, placing both colors at the stops' shared offset instead of blending between them.

<!-- entry: fix visual -->
