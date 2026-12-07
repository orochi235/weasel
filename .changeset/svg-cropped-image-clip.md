---
'@weasel-js/svg': patch
---

`parseSvg` keeps a `clip-path` on the group around a cropped image weasel wrote, which it used to drop.

<!-- entry: fix visual -->
