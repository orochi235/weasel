---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

Alt-click Insert anchor is offered only where it would insert: on a spiro curve it finds the drawn curve rather than its control polygon, and it stands aside where an extension refuses the split or no point is given

`PathRepresentation` takes an optional `insertAt(deps, at)` answering a `PathInsertion` (the edit path, its origins, and the new anchor's index), planned against the drawn curve. A representation without it takes no inserted anchors. Cut path at anchor is likewise off with no point.

<!-- entry: fix api -->
