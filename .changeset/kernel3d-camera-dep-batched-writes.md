---
'@weasel-js/kernel3d': patch
---

`createCameraDep` answers with the camera it last set until the world shows a different one, so wheel and pinch dolly steps that arrive before a React host re-renders all add up.

<!-- entry: fix -->
