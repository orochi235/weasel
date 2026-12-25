## An upright bake accepts elliptical arcs that glyph measurement rejects
- where: packages/cursor/src/path.ts:23 (readCursorPath)
- scenario: Bake a custom glyph with `M 6 12 A 6 4 0 0 1 18 12` at the default angle. The baker emits an ellipse, but measuring the same glyph with haloFitsInBox throws. The guide limits authored arcs to circles and promises rejection outside the dialect. The documented rejection during rotation works already. The upright bake bypasses that check.
- evidence: read
- severity: low
- fix: packages/cursor/src/types.ts
- size: function
- cause: arc dialect validation lives in measurement only
- confidence: sure

## A no-op arc makes glyph measurement report paint outside the box
- where: packages/cursor/src/types.ts:123 (walk)
- scenario: Measure a glyph whose stroke path is `M 1 1 A 5 5 0 0 1 1 1 M 10 12 L 14 12`. SVG omits the coincident-endpoint arc, so only the centered stroke paints and is safe to rotate. The walker visits the unpainted corner and rotationFitsInBox returns false, so baking a turn throws.
- evidence: read
- severity: low
- size: function
- cause: endpoints visited before checking whether the arc draws
- confidence: sure

## Valid typed CSS arithmetic is rejected when an intermediate unit is squared
- where: packages/cursor/src/cssMath.ts:101 (product)
- scenario: Use `url("cursor.png") calc(4px * 6px / 3px / 2px) 0, pointer` as a fallback. CSS typed arithmetic cancels the length units and yields the hotspot coordinate 4. The validator rejects the first multiplication because both operands are lengths, so the documented CSS math fallback throws before it reaches the browser.
- evidence: read
- severity: low
- size: design
- cause: intermediate types cannot represent unit powers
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
