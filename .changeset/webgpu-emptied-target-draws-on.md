---
'@weasel-js/renderer': patch
---

On WebGPU, a target's color emptied by `writeTexture` during its pass takes the rest of that pass's draws, as on WebGL.

<!-- entry: fix visual -->
