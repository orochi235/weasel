---
"@weasel-js/font": patch
---

Font warmup loads the shaping outline for the atlas face that will draw, and a failed outline leaves the usual atlas fallback available.

<!-- entry: rank=4 fix -->
