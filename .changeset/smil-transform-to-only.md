---
'@weasel-js/svg': patch
---

`parseSvg` imports an `<animateTransform>` given only `to`, starting it from the element's own transform where that is one function of the animated type, or none.

<!-- entry: fix -->
