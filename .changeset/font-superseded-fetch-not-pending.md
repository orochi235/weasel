---
'@weasel-js/font': patch
---

A family whose `replace` registration failed falls back at once, rather than counting as loading until the fetch it replaced settles.

<!-- entry: fix -->
