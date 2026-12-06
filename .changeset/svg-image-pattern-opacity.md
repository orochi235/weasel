---
'@weasel-js/svg': patch
---

`parseSvg` keeps an image pattern's picture opacity on the paint, and reads a picture that is not displayed or is hidden as a tile that paints nothing.

<!-- entry: fix visual -->
