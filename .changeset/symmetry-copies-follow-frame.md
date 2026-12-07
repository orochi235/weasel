---
'@weasel-js/symmetry': minor
---

A symmetry group's copies turn, mirror, and scale with the group and the containers above it. The guide, its handles, path editing, and baking agree.

The spec's angles and distances are measured in the group's frame. `symmetryOf` and the controller's `read` answer the frame as `frame` beside the spec and center (the new `SymmetryReading` type), a guide source may pass it, and `guideHandles` takes it as a last argument.

<!-- entry: fix api -->
