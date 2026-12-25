---
'@weasel-js/renderer': patch
---

WebGPU frees a deleted texture, buffer, or target at once when nothing will draw after it, rather than at the next draw

A tile bake's scratch target and an idle canvas's backing textures after a resize no longer stay allocated until another frame.

<!-- entry: fix perf -->
