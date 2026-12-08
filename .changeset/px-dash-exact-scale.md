---
'@weasel-js/renderer': patch
---

A dash on a `{ px }` stroke measures its pixel length on screen at every zoom and font size, on paths and outlined text alike, rather than stretching with the width's snapped scale.

<!-- entry: fix visual -->
