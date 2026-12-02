---
'@weasel-js/theme': patch
---

`derive` reads an inherited entry at a value only a child theme adds to an axis as the parent's default.

That is what the runtime shows there, so `generateTokens` no longer refuses such a child, and the child's own rules over inherited colors keep their values.

<!-- entry: fix -->
