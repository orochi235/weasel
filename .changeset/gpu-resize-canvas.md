---
"@weasel-js/renderer": major
---

Resizing resets the WebGPU canvas, including when its dimensions stay the same. If you implement `GpuDevice`, add `canvasResized()`. Call it after writing backing dimensions directly or use `WeaselRenderer.resize`.

<!-- entry: rank=10 breaking fix visual -->
