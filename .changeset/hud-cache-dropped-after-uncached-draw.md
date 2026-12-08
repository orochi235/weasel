---
'@weasel-js/hud': patch
---

A HUD widget that stops declaring `deps` and later declares them again draws afresh, rather than reusing the frame it cached before.

<!-- entry: fix visual -->
