---
'@weasel-js/ui': patch
---

A `GradientHandles` drag ends without committing when the gradient switches kind under it, keeping the new gradient, rather than going on to edit whatever the new kind's handle in that place controls.

<!-- entry: fix -->
