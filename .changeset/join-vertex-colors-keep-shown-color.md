---
'@weasel-js/path-tools': major
---

Join keeps every anchor's color as it showed, where one path has per-anchor colors and the other has none or paints differently

Where both paths share a solid paint, the paint stays and the path without colors joins as white. Where their paints differ, each anchor stores the color it showed and the joined fill or stroke is painted opaque white.

<!-- entry: fix visual -->
