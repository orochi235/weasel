---
"@weasel-js/diagram": minor
---

`setThemeValue` and `themeValue` reach a box's `header` and `headerText` colors and a connector's `edge.label`, so a theme editor can change every color a theme draws.

`ThemePath` takes `header` and `headerText` wherever it took `fill`, `stroke` and `text` (the new `ThemeBoxField` type names the five), and `['edge', 'label']`.

<!-- entry: api new -->
