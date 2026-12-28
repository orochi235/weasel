---
'@weasel-js/svg': patch
---

An exported marker leaves its open contours unfilled where its path's `openFill` is `'none'`, as the canvas draws it.

<!-- entry: fix visual -->
