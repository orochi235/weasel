---
"@weasel-js/diagram": minor
---

`diagramThemeFromTokens` reads the unit of `--wzl-font-size`, and takes a `rem` size when given `rootFontSize`.

A size in `pt` or another absolute unit is converted to px. A `rem` size needs the root element's font size; without it, as for `em`, `%`, and `calc()`, the theme takes `paper`'s size.

```ts
const root = document.documentElement;
diagramThemeFromTokens((token) => getComputedStyle(root).getPropertyValue(token), {
  rootFontSize: parseFloat(getComputedStyle(root).fontSize),
});
```

<!-- entry: fix api -->
