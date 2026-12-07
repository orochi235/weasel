---
'@weasel-js/svg': patch
---

`parseSvg` reads a marker `orient` with a plus sign, such as `+45`, rather than pointing it at 0 degrees.

<!-- entry: fix visual -->
