---
'@weasel-js/svg': patch
---

`parseSvg` warns and leaves out a SMIL animation whose `href` names another document, rather than animating its parent.

<!-- entry: fix -->
