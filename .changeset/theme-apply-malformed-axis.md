---
'@weasel-js/theme': patch
---

`applyTheme` on a theme with an axis that was loaded as something other than an axis warns of the selected value and applies the rest of the theme, as the other axis helpers do, instead of throwing.

<!-- entry: fix -->
