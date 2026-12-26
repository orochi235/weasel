---
'@weasel-js/svg': patch
---

`parseSvg` and `evaluateMediaQuery` match a `media.type` given in any case, so `{ type: 'PRINT' }` applies `@media print`.

<!-- entry: fix -->
