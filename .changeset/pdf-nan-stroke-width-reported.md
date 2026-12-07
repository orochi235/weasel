---
'@weasel-js/pdf': patch
---

`writePdf` leaves out and reports a path whose stroke width is NaN or infinite, as it does any command holding a number PDF cannot write.

<!-- entry: fix -->
