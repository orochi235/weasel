---
'@weasel-js/svg': patch
---

`svgNodesToKitDrafts` leaves out a page background inside a page's group, as it does one at the top of the document, rather than drafting it as a shape.

<!-- entry: fix -->
