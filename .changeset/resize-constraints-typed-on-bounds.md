---
'@weasel-js/core': minor
'@weasel-js/editing': minor
---

Resize constraints can be given for any pose type without a cast.

`ResizePolicy`, `ResizeOptions.behaviors`, and `useResizePolicyDepSource` typed them `never` unless the pose was a
rect, though a constraint always reads and rewrites the box the drag shapes. The lists are `readonly` now, so code that
pushed into a policy's `constraints` builds a new array.

<!-- entry: fix api -->
