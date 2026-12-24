---
'@weasel-js/editing': patch
'@weasel-js/core': patch
---

A shape being drawn previews and snaps in the container it will land in, when that container changes during the drag.

The container is read live, not fixed at the press: when `insertInto` names another node, or the one it named is deleted or stops admitting children, the preview's copies, its landing, and the snapping follow. The start stays where it was put. `createSpanSnap` reads a `common` function each time the end snaps, and a new `parent` reopens the end's session.

<!-- entry: fix -->
