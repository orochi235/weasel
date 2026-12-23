---
'@weasel-js/core': patch
---

`useRigNode` keeps its last rig while its node, or a container above it, is flattened by a singular `transform`, rather than throwing.

<!-- entry: fix -->
