---
'@weasel-js/svg': patch
---

`svgClipBinder` moves a clipped group's clip with its artwork when the group's transform animates, rather than leaving the clip in place to hide what moved out of it.

<!-- entry: fix visual -->
