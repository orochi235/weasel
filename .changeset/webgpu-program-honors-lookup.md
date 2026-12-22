---
'@weasel-js/renderer': patch
---

On WebGPU, a program answers `has`, `array` and every uniform setter only for the names it was looked up through, as the WebGL backend does.

<!-- entry: fix -->
