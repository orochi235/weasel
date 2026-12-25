---
'@weasel-js/theme': patch
---

`resolveTheme` and `blendTheme` give every built-in token for a theme that extends `null`, taking the ones it leaves out from the built-in theme, as `ResolvedTheme` promises.

`applyTheme` still declares only the theme's own tokens.

<!-- entry: fix -->
