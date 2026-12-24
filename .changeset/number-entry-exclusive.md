---
'@weasel-js/geom': major
'@weasel-js/core': major
---

`NumberEntry` refuses an entry naming both `to` and `by` at compile time, so `useAnchorFields().write` no longer accepts one the action discards

This narrows the type: `{ to: number; by?: never } | { by: number; to?: never }`. `SetAnchorFieldParams` is now `{ field: AnchorField } & NumberEntry`. Code passing both had no effect before and now fails to compile.

<!-- entry: fix breaking -->
