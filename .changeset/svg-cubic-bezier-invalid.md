---
'@weasel-js/svg': patch
---

`parseSvg` drops a `cubic-bezier()` whose x coordinates leave 0 to 1, so the easing declared before it stands.

<!-- entry: fix -->
