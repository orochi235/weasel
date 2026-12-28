---
'@weasel-js/svg': patch
---

An SVG export hands a custom painter `ctx.inherited` only for the fields its node sets to `'inherit'`, as the canvas does.

<!-- entry: fix visual -->
