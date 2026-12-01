---
'@weasel-js/renderer': patch
---

`WeaselRenderer.programsReady()` counts a WebGL program whose link failed as finished every time, as WebGPU does, rather than throwing once. The frame that draws with it throws its `ShaderCompileError`.

<!-- entry: fix -->
