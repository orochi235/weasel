---
'@weasel-js/pdf': patch
---

Two embedded font subsets in one PDF always get different subset tags, so faces drawing the same glyphs, or sharing a PostScript name, no longer write the same font name.

<!-- entry: fix data -->
