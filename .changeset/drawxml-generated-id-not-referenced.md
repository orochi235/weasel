---
'@weasel-js/diagram-formats': patch
---

A draw-style XML cell with no id is no longer given the id a dangling reference names, so a connector to a missing cell stays loose instead of attaching to it.

<!-- entry: fix data -->
