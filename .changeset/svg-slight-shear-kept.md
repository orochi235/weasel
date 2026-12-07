---
'@weasel-js/svg': patch
---

`parseSvg` keeps a slight shear on a large image, text, or path, where it used to drop one that moved the far edge visibly.

<!-- entry: fix visual -->
