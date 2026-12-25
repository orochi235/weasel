## Cursor hotspot math rejects dimension cancellation across a product
- where: packages/cursor/src/cssMath.ts:101 (product)
- scenario: Supply `url("cursor.png") calc(24 * 1px / 2px) 0, crosshair` as a fallback for a generated cursor, then change the first 24 to a CSS expression that produces a reciprocal length, as in `calc(24 / 2px * 1px)`. The second expression still computes the number 12 under CSS typed arithmetic, but the parser rejects the intermediate inverse length and resolveCursor throws.
- evidence: read
- severity: low
- fix: packages/cursor/src/cssMath.ts
- size: design
- cause: intermediate numeric types cannot represent inverse dimensions
- confidence: sure

## Clearing a CSS override can undo another writer's painted suppression
- where: packages/cursor/src/cursorSink.ts:71 (clearOverride)
- scenario: On a store with a painted override, use an override-only sink to show `grab`. The sink saves the painted override and writes the sentinel `'none'`. If a consumer then explicitly writes `painted.setOverride('none')` to keep painting suppressed, clearing the sink's override restores the old painted cursor. The intervening write should keep suppression in effect.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts, packages/cursor/src/paintedCursorState.ts
- size: design
- cause: override ownership inferred from a shared sentinel value
- confidence: sure

## A released sink retains an idle painted state
- where: packages/cursor/src/cursorSink.ts:101 (paintedWriter)
- scenario: Mount a painted state returned by a mutable target getter, set a base, and release it as part of unmount. If the getter's reference is then cleared and the sink stays alive for reuse, its attachment map still holds the released store and everything the store retains until another write. Release should drop the idle attachment once both slots have been relinquished.
- evidence: read
- severity: low
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: active target stays in the attachment map without owned slots
- confidence: sure

## An omitted arc can make a glyph fail rotation validation
- where: packages/cursor/src/types.ts:137 (walk)
- scenario: Bake a 24-unit glyph with a central triangle and a separate stroke path `M 1 1 A 3 3 0 0 1 1 1` at a quarter turn. SVG omits the same-endpoint arc, leaving only a move, which paints nothing. The bounds walker still measures the point at (1, 1) with a stroke margin and the bake throws, even though the central triangle fits at every rotation.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: arc bounds visit endpoints even when SVG omits the segment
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
