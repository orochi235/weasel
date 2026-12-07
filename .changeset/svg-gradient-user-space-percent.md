---
'@weasel-js/svg': patch
---

`parseSvg` resolves a `userSpaceOnUse` gradient's percentages in the viewport of the element it paints, a nested `<svg>`'s included.

<!-- entry: fix visual -->
