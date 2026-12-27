---
"@weasel-js/font": patch
---

The outline tier refuses a font whose `cmap` subtable is cut short, rather than drawing letters as glyphs read out of the bytes after it.

<!-- entry: rank=1 fix visual -->
