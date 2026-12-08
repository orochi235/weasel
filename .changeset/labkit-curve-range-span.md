---
'@weasel-js/labkit': patch
---

`f.curve().range(min, max)` throws when `min` equals `max`, since a curve with no span of y cannot be drawn or edited.

<!-- entry: fix -->
