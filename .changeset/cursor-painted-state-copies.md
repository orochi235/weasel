---
"@weasel-js/cursor": patch
---

A painted cursor edited in place and set again on a `PaintedCursorState` redraws at its new size, angle, or glyph.

The store keeps a copy of each cursor, so `getOverride()` and `current().cursor` return an equal object rather than the one passed in.

<!-- entry: fix -->
