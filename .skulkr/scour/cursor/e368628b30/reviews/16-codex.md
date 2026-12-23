## Small baked brush rings clip their chrome-weight halo
- where: packages/cursor/src/bake.ts:124 (bakeCursor)
- scenario: A screen brush with a 5 px radius uses a 12 px image. Its authored 9.9-unit radius becomes 4.95 px, leaving 1.05 px of padding, but the fixed chrome halo extends another 2.1 px. The SVG clips the outer halo at all four sides, while the painted tier draws the complete ring.
- evidence: read
- severity: medium
- size: function
- cause: viewBox padding is scaled with geometry while stroke width is held fixed
- confidence: sure

## World brush rings reject NaN despite promising the default ring
- where: packages/cursor/src/brushRing.ts:20 (brushRing)
- scenario: A caller following the documented invalid-radius behavior passes NaN to both unit variants. The px variant returns a spec that resolves to the default size, but the world variant throws before the resolver can apply that default.
- evidence: read
- severity: low
- size: line
- cause: world overflow check also rejects NaN
- confidence: sure

## A malformed image-set fallback can invalidate the entire baked cursor
- where: packages/cursor/src/bake.ts:56 (bakeFallback)
- scenario: A tool supplies `image-set(), crosshair` as a fallback. The matcher accepts the empty image-set and returns it as part of the baked CSS cursor. CSS rejects the declaration, so the new glyph and crosshair both fail to appear. The documented contract calls for a RangeError on an invalid fallback.
- evidence: read
- severity: low
- size: function
- cause: image-set contents are matched as arbitrary text
- confidence: sure

## Clearing a painted override from a subscription can leave a ghost cursor
- where: packages/cursor/src/cursorSink.ts:94 (createCursorSink)
- scenario: An override-only sink writes its first painted override. A painted-state subscriber clears the override immediately, for example when applying a cursor visibility policy. The nested write finds no recorded painted ownership and leaves the painted override in the store. The outer write then records ownership after the clear and leaves the native cursor visible alongside the painted cursor.
- evidence: read
- severity: medium
- size: function
- cause: override ownership is recorded after the synchronous change notification
- confidence: sure

## Adding a mark to a glyph with an existing overlay can bury the mark halo
- where: packages/cursor/src/mark.ts:64 (markedGlyph)
- scenario: A custom glyph has an ink overlay and a slot for a mark that partly overlaps that overlay. markedGlyph merges the overlay and mark into one over array. cursorPaintOps draws the mark halo before the existing overlay ink and the ink covers the separator. The mark is supposed to draw halo and all after the existing overlay.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts, packages/cursor/src/mark.ts, packages/cursor/src/paint.ts
- size: design
- cause: distinct overlay layers are flattened into one paint pass
- confidence: sure

## Typed cursor specs allow marks on glyphs with no slot
- where: packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)
- scenario: An editor declares `{ glyph: 'brush', mark: 'add' }` as a CursorSpec to mark its add brush. The declaration typechecks and then throws when the tool is activated. The same combination typechecks through cursorFor and cursorGlyph. The name of the glyph determines whether a mark is supported.
- evidence: read
- severity: medium
- fix: packages/cursor/src/resolve.ts, packages/cursor/src/registry.ts, packages/cursor/src/pbt.fixture.ts
- size: design
- cause: glyph and mark option types are independent
- confidence: sure

## Cursor specs silently discard fixed size when world radius is also set
- where: packages/cursor/src/resolve.ts:91 (resolveCursor)
- scenario: A tool spreads its existing `{ glyph: 'brush', size: 48 }` spec and adds `worldRadius: 10` expecting the 48 px size to remain available when the cursor is drawn. The spec typechecks, but the world branch discards the fixed size entirely. The declared sizing modes should reject simultaneous settings.
- evidence: read
- severity: low
- size: design
- cause: alternative sizing modes are modeled as independent optional fields
- confidence: sure

## A short circular arc can incorrectly make a glyph fail the fit guards
- where: packages/cursor/src/types.ts:131 (walk)
- scenario: A custom 24-unit cursor uses a 1-unit stroke for `M 8 12 A 10 10 0 0 1 16 12`. The minor arc moves only about 0.84 units away from the chord, and with its halo it fits even when rotated. The walk measures the entire radius-10 circle with its center over 9 units off the box center. Both fit guards reject the glyph and a nonzero bake step throws.
- evidence: read
- severity: medium
- size: function
- cause: bounds include the unpainted portion of the arc's circle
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

<!-- done: 8 findings, files read: 12 -->
