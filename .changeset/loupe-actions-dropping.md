---
"@weasel-js/loupe": patch
---

`createLoupeActions` calls `dropping` on the input it was given, so a class instance works and a replaced method is heard.

<!-- entry: fix -->
