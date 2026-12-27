---
"@weasel-js/font": patch
---

`warmFonts` waits for the face each font draws with when it resolves

A font whose outline fails to load, or is released while `warmFonts` waits, has the atlas it falls back to loaded too.

<!-- entry: fix -->
