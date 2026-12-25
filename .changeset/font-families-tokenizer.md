---
"@weasel-js/font": patch
---

`fontFamilies` and `serializeFontFamilies` read a family list as CSS tokenizes it: comments drop out, and escaped spaces and non-CSS spaces such as U+00A0 stay in the name.

<!-- entry: fix -->
