---
'@weasel-js/diagram-formats': patch
---

A draw-style XML page an author named `Page 1` keeps that name through export and import, and an unnamed page stays unnamed wherever it moves.

The writer marks an unnamed page's `<diagram>` with `weaselUnnamed`, holding the name it was written under. A file written before this has no mark, so its `Page N` names now read as names the author gave.

<!-- entry: fix data -->
