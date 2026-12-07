---
'@weasel-js/svg': patch
---

`parseSvg` starts a `<text>` where its first `<tspan>` places it with an `x` of its own, rather than at the text's `x`.

<!-- entry: fix visual -->
