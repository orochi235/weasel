---
'@weasel-js/pdf': patch
---

Text `writePdf` leaves out for a non-finite coordinate no longer counts toward the document's language, so the text it writes still sets `/Lang`.

<!-- entry: fix -->
