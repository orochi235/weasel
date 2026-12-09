---
'@weasel-js/font': patch
---

`textureCacheKey` prefixes a font atlas's key with `font:`, so an atlas never shares a GPU texture with an image.

<!-- entry: fix -->
