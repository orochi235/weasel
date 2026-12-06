---
'@weasel-js/svg': patch
---

`parseSvg` reads a nested `<svg>` with an `id` as a group carrying that id, rather than putting it on its one child or dropping it.

<!-- entry: fix data -->
