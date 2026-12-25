## Cursor fallback math rejects valid products with canceling units
- where: packages/cursor/src/cssMath.ts:101 (product)
- scenario: A fallback of `url(cursor.svg) calc(2 * 12px / 3px) calc(12px * 2px / 3px / 2px), crosshair` has two numeric hotspots in a browser supporting CSS typed arithmetic. The second simplifies to 4, but the validator rejects the intermediate length squared and throws before returning a cursor. Type checking should use the final type after the units cancel.
- evidence: read
- severity: low
- fix:
- size: design
- cause: intermediate dimensions limited to single unit types
- confidence: sure

## A whitespace-only CSS override hides the base cursor
- where: packages/cursor/src/cursorSink.ts:118 (shown)
- scenario: Set a painted brush as the base and feed `resolveCursor('   ')` as an override from a blank cursor field. The sink treats the whitespace as an active CSS cursor, writes the painted override sentinel, and attempts to assign a value with no CSS cursor tokens. The brush disappears even though an empty override is supposed to leave it showing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty detection compares only with the zero-length string
- confidence: sure

## A skipped SVG arc can disqualify an otherwise rotatable cursor
- where: packages/cursor/src/types.ts:137 (walk)
- scenario: A custom stroke glyph in a 24-unit box uses `M 1 1 A 3 3 0 0 1 1 1 M 10 12 L 14 12` with width 1. SVG omits the identical-endpoint arc, leaving just the centered line. The bounds walker counts the isolated point at (1, 1) as painted before it inspects the arc, so a quarter-turn bake rejects the glyph even though the visible stroke fits at every angle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arc start counted before determining whether a segment is drawn
- confidence: sure

## Reusing a lazy pointer reader can leave the painted cursor at its old position
- where: packages/cursor/src/paintedCursorState.ts:111 (setPointerFrom)
- scenario: A canvas host supplies a stable reader of its latest pointer position to `setPointerFrom` on each move and redraws from `subscribe`. After the first move with a painted cursor active, the next move updates the position captured by the reader and calls `setPointerFrom` again. The store skips notification because the reader has the same identity, although `current()` now returns a different point and the subscriber needs to redraw.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reader identity used as a proxy for its result
- confidence: sure

## Files read
packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cssMath.ts
packages/cursor/src/cssTokens.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/path.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 4 findings, files read: 16 -->
