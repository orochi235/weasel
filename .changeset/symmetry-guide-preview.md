---
"@weasel-js/symmetry": major
---

Symmetry guide previews leave the document intact while a handle is dragged.

If you call `controller.preview(id, change)` directly, release the preview with `controller.preview(id, null)` and call `controller.update(id, change)` to save the edit.

<!-- entry: rank=5 breaking fix -->
