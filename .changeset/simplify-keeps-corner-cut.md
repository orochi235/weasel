---
"@weasel-js/geom": patch
---

Simplifying a path keeps each rounded corner drawn the size it was, rather than letting a corner held small by a short segment grow when that segment is merged away.

<!-- entry: fix visual -->
