## A replacement cursor target inherits the previous target's CSS acceptance verdict
- where: packages/cursor/src/cursorSink.ts:168 (takes)
- scenario: A sink writes a custom cursor CSS value to a target whose style setter refuses it, then the target getter starts returning an element whose setter accepts it. The same base or override is still discarded because the cached refusal follows the string alone. In the reverse direction the sink treats a refused override as active and silences a painted base.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: verdict cache lacks target identity
- confidence: sure

## Invalid rest CSS can keep a cleared native override visible
- where: packages/cursor/src/cursorSink.ts:203 (write)
- scenario: Set the base to null with a stale or unsupported CSS cursor string as rest, set a valid native grab override, then clear the override. Assigning the unsupported rest to a real CSSStyleDeclaration leaves grab in place. The cursor should revert to the element's own cursor once neither slot has a usable value.
- evidence: read
- severity: medium
- fix: packages/cursor/src/cursorSink.ts
- size: function
- cause: rest bypasses CSS acceptance handling
- confidence: sure

## A zero-width detail can force padding or reject a rotation
- where: packages/cursor/src/types.ts:188 (cursorOverflow), packages/cursor/src/types.ts:218 (rotationFitsInBox)
- scenario: An author reuses a mark outline as a detail path and sets its width to 0 to hide it in one variant. With a centered visible glyph and the hidden detail running to the box corner, a quarter-turn bake throws even though all visible paint fits. If that hidden path runs one unit beyond the box, an upright bake at 128px also throws because it pads for a detail that has neither visible stroke nor fill.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: invisible details still contribute geometry to paint bounds
- confidence: sure

## A form feed in an authored path makes the baked SVG unreadable
- where: packages/cursor/src/path.ts:23 (readCursorPath), packages/cursor/src/bake.ts:108 (renderOp)
- scenario: Bake a custom glyph whose multiline path uses a form feed between two commands, for example M 6 6 followed by a form feed then L 12 12. The path reader accepts the separator, and the baker puts it verbatim in the SVG attribute. XML 1.0 disallows the character, so the browser falls back to the keyword for the entire image. The baker promises to reject data SVG cannot read.
- evidence: read
- severity: low
- fix: packages/cursor/src/path.ts
- size: line
- cause: tokenizer accepts whitespace forbidden in XML
- confidence: sure

## A fallback hotspot using a one-sided CSS clamp is refused
- where: packages/cursor/src/cssMath.ts:53 (FUNCTIONS), packages/cursor/src/cssMath.ts:73 (mathFunction)
- scenario: Use url(pointer.cur) clamp(0, 4, none) 2, pointer as a fallback. CSS math permits none for the upper bound, giving a hotspot of (4, 2). The validator treats none as an invalid operand and bakeCursor throws before emitting even the primary glyph.
- evidence: read
- severity: low
- fix: packages/cursor/src/cssMath.ts
- size: function
- cause: clamp modeled as three mandatory numeric operands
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

<!-- done: 5 findings, files read: 16 -->
