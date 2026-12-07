---
'@weasel-js/ui': patch
---

`<Icon filled>`'s `fillOpacity` tints only the shaded region, so a solid part of a custom glyph's own drawing keeps its full opacity.

<!-- entry: fix visual -->
