---
'@weasel-js/svg': patch
---

A SMIL path morph keeps coordinates smaller than a millionth, which a small viewBox magnifies, rather than rounding them to zero.

<!-- entry: fix visual -->
