---
'@weasel-js/theme': patch
'@weasel-js/labkit': patch
---

The docs say that `ThemeContext` provided as `null` hides an outer theme from context readers only, while CSS still inherits it.

A subtree whose DOM and canvas must agree wraps its children in a `<ThemeProvider>` of the theme it wants.

<!-- entry: fix -->
