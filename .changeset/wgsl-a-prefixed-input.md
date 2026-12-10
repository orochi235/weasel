---
'@weasel-js/renderer': patch
---

A WGSL vertex shader declaring both `position` and `a_position` binds each to its own location, whichever it declares first.

<!-- entry: fix -->
