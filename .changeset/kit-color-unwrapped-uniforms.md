---
"@weasel-js/renderer": patch
---

A WebGL shader the renderer cannot wrap keeps its own `weasel_fade`, `weasel_colorDelta` and `weasel_colorBias` uniforms: a group's opacity and color matrix no longer write into them.

<!-- entry: fix visual -->
