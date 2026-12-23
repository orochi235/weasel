---
"@weasel-js/renderer": patch
---

WebGL sampler array aliases share texture units, and declared slots optimized away by the linker ignore texture writes. Set samplers with setTexture.

<!-- entry: fix -->
