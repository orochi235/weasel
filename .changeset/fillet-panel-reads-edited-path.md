---
'@weasel-js/path-tools': minor
'@weasel-js/core': minor
---

The fillet panel shows the corners of the path being anchor-edited where a path-edit representation makes it differ from the drawn one.

A `PathEditHost` may take `setEditablePath`, which the canvas hands its reader of that path; `createPathEditHost`'s store takes it and answers `editablePath(id)`, and `FilletControlsSelection` reads an optional `editablePath`.

<!-- entry: fix api -->
