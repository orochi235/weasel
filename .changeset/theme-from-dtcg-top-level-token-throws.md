---
'@weasel-js/theme': patch
---

`fromDtcg` throws, naming the entry, on a token outside any type group. It loaded the theme without that token.

<!-- entry: fix -->
