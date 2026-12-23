---
'@weasel-js/theme': patch
---

`parseTokenValue` keeps the quotes on a font family named like a CSS keyword, so `"serif"` stays a font of that name.

<!-- entry: fix -->
