---
'@weasel-js/svg': patch
---

`parseSvg` reads a marker's `context-stroke` or `context-fill` drawn at 0 opacity as no paint, and warns of a partial one.

<!-- entry: fix visual -->
