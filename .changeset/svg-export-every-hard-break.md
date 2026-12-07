---
'@weasel-js/svg': patch
---

SVG export without a text layout breaks lines at CR LF, CR, and the Unicode line and paragraph separators, as text layout does, not only at LF.

<!-- entry: fix -->
