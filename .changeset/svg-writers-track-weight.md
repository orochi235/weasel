---
'@weasel-js/svg': patch
---

`serializeCssAnimatedSvg` and `serializeSmilAnimatedSvg` warn of a track's `weight`

A track weighed against the others on its target was written whole without a word. It still is, with a warning, and one whose weight is keyed is skipped, here and in `writeLottie`.

<!-- entry: fix behavior -->
