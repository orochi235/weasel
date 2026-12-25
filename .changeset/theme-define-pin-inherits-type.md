---
'@weasel-js/theme': patch
---

A `defineTheme` pin that omits its type, description or scope takes them from the component or inherited token it replaces, so a bare font stack or easing curve is written as that token's type.

<!-- entry: fix -->
