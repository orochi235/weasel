---
'@weasel-js/font': patch
---

`textureCacheKey` names a font atlas under a `font:` prefix, so an atlas no longer shares a GPU texture with an image or texture whose id matches its `Family|weight|style` key.

<!-- entry: fix -->
