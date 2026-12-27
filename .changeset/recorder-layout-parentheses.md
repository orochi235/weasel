---
"@weasel-js/renderer": patch
---

The WebGL test recorder reads a vertex input’s layout location when its expression has parentheses, as in `layout(location = (1 + 2))`.

<!-- entry: rank=-5 fix -->
