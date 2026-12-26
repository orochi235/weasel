---
"@weasel-js/renderer": patch
---

On WebGL, moving a scissor rect after handing it to a pass no longer leaves a draw's target sampling stale mipmaps.

<!-- entry: fix visual -->
