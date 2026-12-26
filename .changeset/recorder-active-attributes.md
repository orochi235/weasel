---
"@weasel-js/renderer": patch
---

The WebGL test recorder answers `getAttribLocation` with `-1` for a vertex input the shader never reads.

<!-- entry: rank=-5 fix -->
