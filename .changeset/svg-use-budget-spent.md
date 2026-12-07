---
'@weasel-js/svg': patch
---

Once `parseSvg` has refused a `<use>` for drawing more than `USE_ELEMENT_BUDGET` elements, it refuses the rest without counting what their targets hold.

<!-- entry: fix perf -->
