---
"@weasel-js/renderer": patch
---

Custom GLSL uniforms keep their values when their names match the renderer’s picking or group color uniforms.

The renderer now gives the uniforms it adds names the shader does not use. A shader it cannot wrap, one with two outputs say, that declares `u_weaselId` itself still writes its own ids, and is still handed them.

<!-- entry: rank=10 fix visual -->
