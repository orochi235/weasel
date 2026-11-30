---
'@weasel-js/theme': patch
---

`applyTheme` warns instead of throwing when the theme has an axis loaded as something other than an axis. It applies the rest of the theme, as the other axis helpers do.

<!-- entry: fix -->
