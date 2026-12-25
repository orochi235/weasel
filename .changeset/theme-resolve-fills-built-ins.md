---
'@weasel-js/theme': patch
---

`resolveTheme` and `blendTheme` fill the built-in tokens a theme extending `null` leaves out from the built-in theme.

`applyTheme` still declares only the theme's own tokens.

<!-- entry: fix -->
