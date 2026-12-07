---
'@weasel-js/svg': patch
---

`parseSvg` keeps a slight shear on a large image, text, or path, which it used to read as no transform where the shear moved the far edge visibly.

<!-- entry: fix visual -->
