---
'@weasel-js/path-tools': patch
'@weasel-js/core': patch
---

The fillet panel shows the selected corners of the path anchor edit edits, so a path-edit representation whose edit path differs from the drawn one no longer leaves it prompting for a corner.

A `PathEditHost` may take `setEditablePath`, which the canvas hands its reader of that path; `createPathEditHost`'s store takes it and answers `editablePath(id)`, and `FilletControlsSelection` reads an optional `editablePath`.

<!-- entry: fix api -->
