---
'@weasel-js/labkit': patch
---

The development warning for a 3D view with no camera notices a raw WebGPU view whose render pass lists its color attachments in an iterator rather than an array.

<!-- entry: fix -->
