---
'@weasel-js/text-dom': patch
---

`charOffsetToDomPosition`, `domPositionToCharOffset`, and `domToRuns` read formatted text made in another window, such as a same-origin iframe.

<!-- entry: fix -->
