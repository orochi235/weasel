---
'@weasel-js/font': patch
---

`loadFontOutlines` moves to a registration that replaced the one it was waiting on as soon as it lands, rather than waiting for the replaced source to settle, which might never happen.

<!-- entry: fix -->
