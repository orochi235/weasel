---
'@weasel-js/symmetry': minor
---

A symmetry group's copies follow the frame it draws in: turning, mirroring, or scaling the group or a container above it turns, mirrors, or scales the whole drawing, and the guide, its handle drags, path editing, and baking all agree.

The spec's angles and distances are measured in the group's frame. `symmetryOf` and the controller's `read` answer the frame as `frame` beside the spec and center (the new `SymmetryReading` type), a guide source may pass it, and `guideHandles` takes it as a last argument.

<!-- entry: fix api -->
