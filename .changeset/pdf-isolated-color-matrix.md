---
"@weasel-js/pdf": patch
---

An isolated group's color matrix applies to its finished surface in a PDF, alpha offset included, as on the canvas.

Where the matrix clips a color, reads alpha, or changes alpha other than by a fade, the group is drawn through `rasterize`, so its text is an image there. Any other matrix leaves the group as vectors and its text selectable. With no hook the matrix applies to each child as before, and `skipped` says so.

<!-- entry: fix visual -->
