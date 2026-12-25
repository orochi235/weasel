---
'@weasel-js/storage': major
---

URL fragment storage rejects a write the browser ignored past its history rate limit, so a record cache keeps it and sends it again rather than reporting it landed.

<!-- entry: fix -->
