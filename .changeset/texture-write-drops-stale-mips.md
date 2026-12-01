---
'@weasel-js/renderer': patch
---

A mipmapped texture rewritten or patched through `GpuDevice` no longer shows its old image when drawn zoomed out.

It samples its top level alone until `generateMipmaps` runs again.

<!-- entry: fix visual -->
