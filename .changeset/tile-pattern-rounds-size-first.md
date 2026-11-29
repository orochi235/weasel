---
'@weasel-js/renderer': patch
---

`createTilePattern` rounds `size` before checking it, so a size such as `0.6` draws a 1-pixel tile as its options promise rather than returning `null`.

<!-- entry: fix -->
