---
'@weasel-js/svg': patch
---

`parseSvg` orders a document's SMIL animations as the document does, so where a `<set>` and an `<animate>` of one attribute overlap, the later one in the document wins.

<!-- entry: fix -->
