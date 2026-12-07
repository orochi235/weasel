---
'@weasel-js/svg': patch
---

`parseSvg` and `svgClipBinder` give the later-beginning of two `animateTransform`s on one element priority, as SMIL does, rather than the later one in the document.

<!-- entry: fix visual -->
