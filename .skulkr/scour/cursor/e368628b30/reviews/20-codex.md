## Baked fallbacks accept invalid image-set resolution expressions
- where: packages/cursor/src/fallback.ts:64 (fallbackKeyword)
- scenario: Pass `image-set(url(cursor.png) calc(1x + 1)), pointer` as the fallback. The parser accepts the dimension plus a unitless number, so baking returns a cursor declaration containing an invalid resolution instead of throwing. CSS rejects the declaration, including the otherwise valid leading baked image.
- evidence: read
- severity: low
- size: design
- cause: math validation checks token order and unit presence but ignores dimensional arithmetic
- confidence: sure

## Baked fallbacks reject valid calculated hotspot coordinates
- where: packages/cursor/src/fallback.ts:106 (fallbackKeyword)
- scenario: Pass `url(cursor.png) calc(2 + 2) 4, pointer` to bake a cursor with a URL fallback. The scanner sees a function where it only accepts a numeric literal, and baking throws even though CSS accepts a calculation producing a number for the hotspot.
- evidence: read
- severity: low
- size: design
- cause: hotspot parsing only accepts number tokens
- confidence: sure

## A restored painted cursor disappears until the pointer moves
- where: packages/cursor/src/paintedCursorState.ts:85 (createPaintedCursorState)
- scenario: With a painted brush visible, set a temporary CSS override and then clear it while the pointer remains stationary. The store discards the last position as soon as the CSS override hides the brush. Clearing the override reactivates the painted base and the sink sets the native cursor to `none`, but `current()` remains null. A keyboard-driven override change can therefore leave the user with no cursor until the next pointer update. The hover channel skips position updates altogether while painting is inactive.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: design
- cause: painted cursor activation has no way to recover the live pointer position
- confidence: sure

## A noncircular SVG arc prevents baking an upright custom cursor
- where: packages/cursor/src/bake.ts:127 (bakeCursor)
- scenario: Bake a 24-unit custom glyph with a radius of 8, centered hotspot, and stroked path `M 4 12 A 8 4 0 1 0 20 12 A 8 4 0 1 0 4 12 Z`. It bakes at the default size, but choosing size 16 with no rotation throws because halo padding invokes the fit walker, which rejects elliptical arcs. The same valid path can be drawn at either size.
- evidence: read
- severity: medium
- fix: packages/cursor/src/types.ts
- size: function
- cause: the padding calculation assumes circular arcs
- confidence: sure

## Uppercase hex escapes can invalidate an otherwise valid URL fallback
- where: packages/cursor/src/fallback.ts:25 (scan)
- scenario: Pass `url(icon\2E png), pointer`. CSS consumes the hex escape and the following separator space to obtain `icon.png`. The unquoted URL scanner recognizes only lowercase hex digits, leaving the space inside the token and making the baker throw. The lowercase spelling `url(icon\2e png), pointer` succeeds.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive URL token regex
- confidence: sure

## Files read

packages/cursor/src/bake.ts
packages/cursor/src/brushRing.ts
packages/cursor/src/cursorSink.ts
packages/cursor/src/fallback.ts
packages/cursor/src/glyphs.ts
packages/cursor/src/index.ts
packages/cursor/src/mark.ts
packages/cursor/src/paint.ts
packages/cursor/src/paintedCursorState.ts
packages/cursor/src/pbt.fixture.ts
packages/cursor/src/registry.ts
packages/cursor/src/resolve.ts
packages/cursor/src/types.ts

<!-- done: 5 findings, files read: 13 -->
