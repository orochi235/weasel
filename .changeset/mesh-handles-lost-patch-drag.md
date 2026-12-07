---
'@weasel-js/ui': patch
---

A `MeshHandles` drag on a patch the mesh loses mid-drag, as by an undo, ends there with `onCancel` and keeps the new mesh, rather than throwing on its next move.

<!-- entry: fix -->
