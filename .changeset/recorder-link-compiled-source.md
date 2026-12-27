---
"@weasel-js/renderer": patch
---

The WebGL test recorder links a program from the source its vertex shader last compiled. A test that links a shader it never compiled gets lookup-order attribute locations, so call `compileShader` first.

<!-- entry: rank=-5 fix -->
