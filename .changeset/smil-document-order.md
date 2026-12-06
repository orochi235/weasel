---
'@weasel-js/svg': patch
---

`parseSvg` orders SMIL animations as the document does, so the later of an overlapping `<set>` and `<animate>` wins.

<!-- entry: fix -->
