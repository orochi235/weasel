---
'@weasel-js/svg': patch
---

An imported `<marker>`'s `refX` and `refY` convert absolute and font-relative units (`1cm`, `2em`), so the marker is anchored where a browser anchors it.

<!-- entry: fix -->
