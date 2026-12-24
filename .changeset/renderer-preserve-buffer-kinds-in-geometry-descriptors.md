---
'@weasel-js/renderer': major
---

Geometry descriptors now require vertex buffers for attributes and index buffers for indices.

Use the inferred buffer kinds from `createBuffer` or annotate stored handles as `GpuBuffer<'vertex'>` or `GpuBuffer<'index'>`.

<!-- entry: fix breaking -->
