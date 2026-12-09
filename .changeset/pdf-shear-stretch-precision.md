---
'@weasel-js/pdf': patch
---

Paths inside nested sheared groups land within the PDF's stated precision, rather than rounding small coordinates to zero.

<!-- entry: fix visual -->
