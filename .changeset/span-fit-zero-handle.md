---
'@weasel-js/geom': patch
---

Deleting an anchor that split a cubic gives back the original cubic when one of its handles sat on its anchor, rather than a curve with a short handle there.

<!-- entry: fix -->
