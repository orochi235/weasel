---
"@weasel-js/core": patch
---

Snapping a pose that has `x`/`y` keeps its other fields, a rotation included, and reads its origin from `x`/`y` even when it carries `kind: 'polygon'` without a packed path.

<!-- entry: fix -->
