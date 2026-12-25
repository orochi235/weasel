---
'@weasel-js/core': patch
---

Stopping a render host cancels the animations its programs started, so their cancel handlers run and the host can be let go

<!-- entry: fix -->
