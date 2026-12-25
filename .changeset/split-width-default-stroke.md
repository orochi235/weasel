---
'@weasel-js/core': patch
---

An anchor added between a set width and an unset one on a stroke with no `width` takes the taper between them

The unset end blends at width 1, the width the stroke draws it at.

<!-- entry: fix -->
