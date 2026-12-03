---
'@weasel-js/svg': patch
---

`parseSvg` lets the later of the `animation` shorthand and an `animation-*` longhand win, by the cascade's order, as a browser does.

<!-- entry: fix -->
