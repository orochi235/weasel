---
'@weasel-js/cursor': minor
'@weasel-js/routing': patch
---

A painted cursor shown again under a resting pointer draws at once, without waiting for the pointer to move.

`PaintedCursorState` gains `setPointerFrom(read)`, for a pointer path of your own: call it in place of `setPointer` while `active()` is false, and `read` runs only when there is a cursor to draw. An object of your own that implements `PaintedCursorState` has to add it.

<!-- entry: fix api -->
