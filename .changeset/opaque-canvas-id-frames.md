---
"@weasel-js/renderer": minor
---

On a WebGL context made with `alpha: false`, `renderIds` picks a group whose `composite` reads destination alpha (`source-in`, `destination-atop`) as the canvas shows it.

The id frame's root target there reads its alpha as 1, as the canvas does. `GpuLimits.opaqueCanvas` reports such a canvas, and `GpuTargetDesc.opaque` asks a WebGL device for a target with no alpha channel.

<!-- entry: fix api -->
