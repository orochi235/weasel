---
'@weasel-js/svg': patch
---

`parseSvg` ignores a declaration in a `@keyframes` block that is invalid or marked `!important`, as CSS does, and says so in `warnings`.

<!-- entry: fix -->
