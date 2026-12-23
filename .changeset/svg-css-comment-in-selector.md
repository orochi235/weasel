---
'@weasel-js/svg': patch
---

`parseSvg` reads a comment inside a CSS selector as nothing, so `rect/**/.accent` matches a `rect` of class `accent`.

<!-- entry: fix -->
