---
'@weasel-js/svg': patch
---

SVG import ignores a length with a unit CSS does not have, such as `20xp`, so a lower-ranked value stands.

<!-- entry: fix -->
