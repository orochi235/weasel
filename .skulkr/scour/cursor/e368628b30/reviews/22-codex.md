## Cursor baking can emit an image above its own 128 px limit
- where: packages/cursor/src/bake.ts:130 (bakeCursor)
- scenario: Bake a custom brush authored in a 256-unit box with radius 127, a centered circular stroke of width 1.6, and size 128. The input size passes the cap. At chrome weight the halo reaches 65.6 px from the center, so the baker adds 2 px on each side and emits a 132 px image. Chrome can drop it and show the fallback, although bakeCursor promises to reject an oversized cursor image.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: cap checked before halo padding
- confidence: sure

## A synchronous subscriber can leave a painted cursor on a stale target
- where: packages/cursor/src/cursorSink.ts:94 (writePainted)
- scenario: Set a painted base on state A, switch the target getter to B, and call setBase again. A subscriber reacts to A's base clearing by replacing B with C and calling setBase on the same sink. The nested write installs the base in C. The outer write then resumes with its captured B, records B as the current target and installs the base there too. A later release clears B while C keeps the stale painted base.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: target transition writes after a reentrant notification
- confidence: sure

## A dimensionless CSS calculation passes fallback resolution validation
- where: packages/cursor/src/fallback.ts:64 (resolution)
- scenario: Pass image-set(url("cursor.png") calc(1dppx / 1dppx)), crosshair as a bake fallback. The quotient is a number, so it cannot serve as the image-set resolution. The validator sees resolution operands and accepts the expression. The baked image is prepended to an invalid CSS cursor value, making the browser reject the entire declaration instead of getting the promised validation error.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: presence of a resolution unit substituted for the expression's result type
- confidence: sure

## A failed image-set resolution parse can be treated as a missing resolution
- where: packages/cursor/src/fallback.ts:96 (imageSet)
- scenario: Pass image-set(url("cursor.png") type("image/png") calc(1dppx +)), crosshair as the fallback. The resolution parser consumes the closing parenthesis of the malformed calculation and reports failure. The type-first branch discards that result, consumes the outer parenthesis, and accepts this invalid CSS as the fallback of the baked URL.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: failed optional parse can consume tokens without invalidating the list
- confidence: sure

## Composing a mark can turn a broken path into a different valid drawing
- where: packages/cursor/src/mark.ts:15 (placeCursorPath)
- scenario: Give markedGlyph a custom mark with path data M 2 2 L 8 2 ? L 8 8 Z. SVG stops drawing at the bad character. tokenizePathData marks the first L argument run as stray and still returns the following commands. The placer ignores the marker because that run already has a full coordinate pair, then emits the later L and Z as valid commands. The composed mark silently gains geometry after the typo instead of rejecting the malformed path.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: discarded tokenizer error marker
- confidence: sure

## A move-only subpath can fail the paint fit check
- where: packages/cursor/src/types.ts:151 (walk)
- scenario: Check a custom ink glyph in a 24-unit box with path M 0 0 M 10 10 L 14 10 L 12 14 Z. The first move draws nothing, so the triangle and its halo fit even when turned. Both fit guards count the bare move as painted geometry. A nonzero bake angle then throws for an otherwise turnable glyph.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: move destinations counted as paint before a segment is drawn
- confidence: sure

## Editing a reusable custom glyph leaves its rotation validation stale
- where: packages/cursor/src/bake.ts:71 (rotationStep)
- scenario: Keep a mutable path object for a custom glyph preview and pass it to bakeCursor at angle Math.PI / 4. Start with M 10 10 L 14 10 L 12 14 Z in a 24-unit box, then change that same path object's d to M 2 2 L 14 10 L 12 14 Z and rebake at the same angle. The structurally typed glyph is accepted on both calls. The second bake uses the changed path data but reuses the earlier fit result by glyph identity, emitting a rotated image with clipped paint where it should reject the turn.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: rotation cache assumes deep immutability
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
<!-- done: 7 findings, files read: 13 -->
