---
'@weasel-js/svg': patch
---

`parseSvg` keeps a shape's own stroke or fill, rather than marking it inherited from its group, where its own transform scales the stroke or moves a user-space gradient or pattern, or its stroke is `non-scaling-stroke`.

<!-- entry: fix visual -->
