---
'@weasel-js/labkit': patch
---

A Reset or a loaded snapshot is never saved beside the instrument undo history of the state it replaced.

An instrument history without `clear` saves nothing after a restart until a saved history is restored into it, so it starts empty on the next load.

<!-- entry: fix data -->
