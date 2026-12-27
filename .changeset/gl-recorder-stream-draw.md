---
"@weasel-js/renderer": patch
---

`createGLRecorder`'s `gl.STREAM_DRAW` has its WebGL value, so a recorded streaming upload can be told from any other usage.

<!-- entry: fix -->
