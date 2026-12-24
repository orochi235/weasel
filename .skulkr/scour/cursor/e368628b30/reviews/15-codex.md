## Small baked brush rings lose their outer halo
- where: packages/cursor/src/bake.ts:134 (bakeCursor)
- scenario: A knead tool with a 5 px brush radius requests brushRing(5), which bakes a 12 px SVG. The ring centerline extends 4.95 px from the center and the fixed-width halo extends another 2.1 px, past the 6 px image edge. The image clips the ring at all four sides, where the painted tier draws the entire halo.
- evidence: read
- severity: medium
- fix: packages/cursor/src/resolve.ts
- size: function
- cause: fixed-width stroke exceeds the scaled viewBox padding
- confidence: sure

## An empty image-set fallback invalidates the primary cursor
- where: packages/cursor/src/bake.ts:46 (bakeFallback)
- scenario: A caller provides `image-set(), crosshair` as a glyph fallback. The validator accepts the empty function and returns the complete declaration, but the browser rejects the entire cursor list, including the valid baked image. The API promises to reject a fallback that does not form a cursor value.
- evidence: read
- severity: medium
- size: function
- cause: image-set validation checks delimiters without checking image entries
- confidence: sure

## Valid CSS comments in a fallback cause cursor resolution to throw
- where: packages/cursor/src/bake.ts:59 (bakeFallback)
- scenario: A tool uses `url("brush.cur"), /* use the system cursor if unavailable */ crosshair` as its fallback. CSS accepts the comment between the comma and the keyword, but the validator compares the comment and keyword together against the keyword set. Resolving the tool's glyph throws instead of returning the cursor.
- evidence: read
- severity: low
- size: function
- cause: fallback parser treats CSS comments as part of tokens
- confidence: sure

## The sink loses an existing inline cursor's priority
- where: packages/cursor/src/cursorSink.ts:114 (createCursorSink)
- scenario: A host sets an HTML canvas's inline cursor to `help !important`, with a stylesheet cursor rule also marked important. The sink writes an override and then clears it. It restores the string `help` with normal priority, letting the stylesheet rule win instead of restoring the cursor the user saw before the override.
- evidence: read
- severity: low
- size: design
- cause: ownership tracks the property value without its CSS priority
- confidence: sure

## Adding a mark merges its halo with an existing overlay
- where: packages/cursor/src/mark.ts:64 (markedGlyph)
- scenario: A custom glyph has a filled badge in its existing `over` layer and a mark slot that overlaps the badge. Composing an add mark is documented to paint its halo after the badge, separating the two fills. The returned glyph puts both into one `over` array, and cursorPaintOps draws both halos before filling either shape. The badge's fill covers the overlapping portion of the add mark's halo.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts, packages/cursor/src/paint.ts
- size: design
- cause: existing overlay and mark share one halo pass
- confidence: sure

## Glyph specs allow marks on glyphs with no mark slot
- where: packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)
- scenario: A tool author writes `{ glyph: 'pencil', mark: 'add' }`, following the mark syntax for a pen tool. The spec type accepts it, but resolving the tool's cursor throws because pencil has no mark slot. The allowed mark field should depend on the glyph name.
- evidence: read
- severity: low
- fix: packages/cursor/src/registry.ts, packages/cursor/src/pbt.fixture.ts
- size: design
- cause: glyph and mark are typed independently
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 6 findings, files read: 12 -->
