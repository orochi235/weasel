## Small baked brush rings lose their outer halo at the image boundary
- where: packages/cursor/src/bake.ts:124 (bakeCursor)
- scenario: Resolve `brushRing(4)` → the ring bakes at 10 CSS px. Its centerline radius is 4.125 px and its fixed chrome halo extends another 2.1 px, past the image's 5 px half-width. The SVG viewport clips the halo on all four sides. A world brush at the same drawn size paints the full outline.
- evidence: read
- severity: medium
- fix: packages/cursor/src/bake.ts, packages/cursor/src/resolve.ts, packages/cursor/src/brushRing.ts
- size: design
- cause: bake scales the geometry and viewport together while holding the stroke weight fixed
- confidence: sure

## World brush rings throw for the documented NaN default
- where: packages/cursor/src/brushRing.ts:21 (brushRing)
- scenario: The function documents that a NaN radius draws the default ring. `brushRing(NaN)` reaches that default through the resolver, but `brushRing(NaN, 'world')` throws in the preflight since NaN is unequal to zero and its projected size is non-finite.
- evidence: read
- severity: low
- size: line
- cause: world overflow preflight also rejects NaN
- confidence: sure

## A CSS comment in a valid fallback makes cursor resolution throw
- where: packages/cursor/src/bake.ts:59 (bakeFallback)
- scenario: Pass `url("/cursors/brush.png"), /* no custom image */ crosshair` as the fallback. CSS accepts the comment between the comma and keyword. The image loop leaves the comment attached to the keyword, so resolving either tier throws instead of using the valid fallback.
- evidence: read
- severity: low
- size: function
- cause: fallback validation compares trimmed source text instead of CSS tokens
- confidence: sure

## An empty image-set fallback invalidates the entire baked cursor declaration
- where: packages/cursor/src/bake.ts:46 (bakeFallback)
- scenario: Pass `image-set(), crosshair` from a cursor theme whose image list is empty. The regex accepts zero entries inside the parentheses and the keyword check passes. The resulting declaration contains an invalid image entry, so the browser drops the whole declaration, including the valid baked glyph, where the API promises a RangeError for an invalid fallback.
- evidence: read
- severity: low
- size: function
- cause: the image-set pattern recognizes balanced delimiters without checking entries
- confidence: sure

## Fit checks reject short arcs whose painted sweep fits at every rotation
- where: packages/cursor/src/types.ts:136 (walk)
- scenario: Use a 24-unit custom glyph with a 1-unit stroke along `M 8 12 A 20 20 0 0 1 16 12`. The minor arc stays within about half a unit of the chord, so the entire stroke and halo sit inside the inscribed circle. The fit checks use the full radius-20 circle and say it does not fit, and `bakeCursor` throws when asked to turn the glyph 90 degrees.
- evidence: read
- severity: medium
- size: function
- cause: arc bounds include portions of the circle outside the drawn sweep
- confidence: sure

## Releasing a cursor loses the original inline CSS priority
- where: packages/cursor/src/cursorSink.ts:70 (giveBack)
- scenario: Mount the sink on an HTMLElement with an inline `cursor: crosshair !important` and a stylesheet rule declaring `cursor: wait !important`. Set a temporary cursor and release the sink. The saved string is only `crosshair`, so the inline cursor is restored at normal priority and the stylesheet's wait cursor wins. The element should return to crosshair.
- evidence: read
- severity: low
- size: design
- cause: ownership records only the declaration value and drops its priority
- confidence: sure

## A mark on a glyph without a slot passes the public types and throws during resolution
- where: packages/cursor/src/resolve.ts:19 (CursorGlyphSpec)
- scenario: A tool declares `{ glyph: 'resize', mark: 'add' }` as its cursor, for example after switching a marked crosshair to the resize glyph. The declaration typechecks, but selecting the tool throws in `cursorGlyph` because resize has no mark slot. The declaration can be ruled out statically based on the built-in glyph table.
- evidence: read
- severity: medium
- fix: packages/cursor/src/resolve.ts, packages/cursor/src/registry.ts, packages/cursor/src/pbt.fixture.ts, packages/cursor/src/index.ts
- size: design
- cause: allowed mark and glyph names are typed independently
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
<!-- done: 7 findings, files read: 12 -->
