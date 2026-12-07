---
'@weasel-js/svg': patch
---

SVG import no longer breaks a line at an empty `<tspan>` with its own position: it positions no character, so the text after it stays on the same line.

<!-- entry: fix -->
