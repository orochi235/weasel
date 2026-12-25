## Screen-space brush rings round away the requested radius
- where: packages/cursor/src/brushRing.ts:25 (brushRing)
- scenario: Request a 60 CSS-pixel radius. The helper rounds the box from about 145.45 to 145 CSS px before resolution selects the painted tier. The painter consequently draws a 59.8125px radius, although it can draw the requested 60px radius.
- evidence: read
- severity: low
- size: line
- cause: premature size rounding
- confidence: sure

## Positive-side padding can still leave the hotspot outside the image
- where: packages/cursor/src/bake.ts:127 (bakeFrame)
- scenario: Bake a 24-unit glyph at its default size with hotspot [26, 12], as a custom glyph with an offset aim point. The two pixels of padding produce a 28px-wide image and place the hotspot at x=28. The subsequent clamp moves it to x=27, shifting the entire cursor one pixel from its intended aim point. The image needs enough room for the hotspot's integer pixel index.
- evidence: read
- severity: low
- size: function
- cause: padding treats the upper image boundary as an addressable pixel
- confidence: sure

## CSS hotspot math rejects valid expressions with units that cancel later
- where: packages/cursor/src/cssMath.ts:101 (product)
- scenario: Use the fallback url(icon.cur) calc(12 * 1px / 2px) 4, crosshair with the factors written as calc(12 / 2px * 1px). The first expression passes and the second throws, although CSS typed arithmetic gives both the unitless hotspot coordinate 6.
- evidence: read
- severity: low
- size: design
- cause: the type representation cannot carry reciprocal units through intermediate products
- confidence: sure

## A trailing CSS comment can make a valid fallback throw
- where: packages/cursor/src/cssTokens.ts:23 (scan via SPACE)
- scenario: Pass a cursor declaration value read from generated CSS ending in crosshair /* default while loading, with the source ending inside that comment. The CSS tokenizer consumes the comment through EOF, leaving crosshair as the value. The fallback scanner emits slash and asterisk tokens and bakeFallback throws.
- evidence: read
- severity: low
- size: line
- cause: comment scanning requires a closing delimiter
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
