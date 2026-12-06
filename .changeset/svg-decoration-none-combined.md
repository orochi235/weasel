---
'@weasel-js/svg': patch
---

SVG import drops a `text-decoration` that puts `none` beside another line or repeats one, such as `none underline`, so a lower-ranked decoration stands.

<!-- entry: fix -->
