---
'@weasel-js/svg': patch
---

SVG import keeps a small skew on a wide image or text box as its transform, rather than flattening the box to zero height.

<!-- entry: fix -->
