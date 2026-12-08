---
'@weasel-js/path-tools': patch
---

A `createPathEditHost` with a `target` and no `modes` closes its target only while a path is open, so closing twice calls `target.close()` once.

<!-- entry: fix -->
