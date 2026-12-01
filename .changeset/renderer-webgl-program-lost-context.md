---
'@weasel-js/renderer': patch
---

On WebGL, a shader program first used while the context is lost draws nothing until the restore, rather than throwing out of the frame.

<!-- entry: fix -->
