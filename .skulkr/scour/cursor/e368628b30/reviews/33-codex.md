## A replacement cursor target inherits the previous target's CSS acceptance verdict
- where: packages/cursor/src/cursorSink.ts:170 (takes)
- scenario: Use the supported structural target with an initial style adapter that rejects a URL cursor, then replace it with an element that accepts the same URL cursor and reapply the override. The sink still shows the base because the first adapter's rejection was cached by CSS string. The new target should decide whether to show the override.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acceptance cache omits target identity
- confidence: sure

## CSS clamp expressions with an open bound are rejected as cursor fallbacks
- where: packages/cursor/src/cssMath.ts:53 (mathFunction)
- scenario: Use `url(cursor.png) clamp(0, 12, none) 4, crosshair` as the fallback to keep the horizontal hotspot nonnegative with no upper bound. CSS defines `none` for either outer clamp argument, and this expression has number type. The validator rejects the identifier as an operand and baking throws before it returns a cursor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clamp arguments only accept numeric expressions
- confidence: sure

## A form-feed in path data makes the baked SVG fail to parse
- where: packages/cursor/src/bake.ts:108 (renderOp)
- scenario: A custom glyph author copies a path containing a form-feed between commands, as in `'M 5 5\fL 18 18'`. The shared path tokenizer accepts the separator, the fit checks use both points, and the baker emits the raw form-feed in the XML attribute. XML 1.0 forbids that character even inside an attribute, so the browser falls back instead of rendering the glyph. Validation should reject that input or serialization should normalize the separator.
- evidence: read
- severity: low
- fix: packages/cursor/src/path.ts
- size: line
- cause: tokenizer whitespace is emitted verbatim in XML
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

<!-- done: 3 findings, files read: 16 -->
