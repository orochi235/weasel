---
'@weasel-js/svg': patch
---

`parseSvg` estimates a fontless `<text>` width at each tspan's own size, so its box and anchor fit the text.

<!-- entry: fix visual -->
