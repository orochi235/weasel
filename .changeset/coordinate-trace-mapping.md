---
"@weasel-js/core": major
"@weasel-js/devtools": major
---

Coordinate traces show which mapping produced a world point and report it before edge-pan clamping.

Consumers that construct coordinate trace entries supply `via` as `canvas`, `override`, or `fallback`.

`CanvasExtensionApi.clientToWorld` takes an optional callback that receives the mapping as a `CoordMapping`.

<!-- entry: rank=3 fix api breaking -->
