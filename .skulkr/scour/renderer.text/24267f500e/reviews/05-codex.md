## In-place color matrix composition overwrites coefficients it still needs
- where: packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)
- scenario: Call the exported helper with an outer matrix that swaps red and green, the identity as inner, and the inner array as out. Writing the first row replaces the identity's red row before the second result row reads it, so both output channels read green instead of swapping red and green.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: output aliases an input during multiplication
- confidence: sure

## A large text layer throws when retained rendering records its text commands
- where: packages/renderer/src/textBounds.ts:94 (collectTexts)
- scenario: Once any text anywhere has been refilled with textCommandFromRunsInto, draw a retained group containing a text layer with 250,000 labels. latestTextRefillIn gathers them with one spread call to Array.push, exceeding browser argument limits and aborting the render. The layer's commands can be collected one at a time.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded spread in a function call
- confidence: sure

## Rotating a glyph also rotates its bounds for an underline that stays horizontal
- where: packages/renderer/src/textBounds.ts:34 (textBox)
- scenario: Draw a single 16px glyph with rotate: 90, underline: true, and 100px of letter spacing in a retained group. Text painting leaves the underline horizontal and extends it to the full pen step. The bound turns that step vertically with the glyph, so the retained surface crops most of the underline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: glyph bounds and unrotated decoration bounds are conflated
- confidence: sure

## An auto-sized right-to-left text gradient starts in the leading visual whitespace
- where: packages/renderer/src/textCommand.ts:176 (textBoxOf)
- scenario: With bidi enabled, use textCommandFromRuns for a right-aligned Hebrew label ending in several spaces, with a horizontal bounds gradient and no explicit width. Layout hangs the spaces to the left, starts line.x0 there, and excludes their width from bounds.width. The gradient then spans from the start of the spaces for only the ink width, so it reaches its last stop too early and may cover all the letters with that stop. The inferred paint origin should use the same ink extent as its width.
- evidence: read
- severity: medium
- fix: packages/text/src/layout/layoutLines.ts
- size: function
- cause: mixes whitespace-inclusive line origin with ink-only width
- confidence: sure

## Standalone text passes a zero-size box to custom paint converters
- where: packages/renderer/src/textCommand.ts:153 (resolveRunPaints)
- scenario: Register a custom paint whose toLocalUnits callback uses the supplied box to turn a fractional band width into a local length, and whose paint schema declares that fraction without a units field. Use it on textCommandFromRuns with width 200 and height 40. The callback receives a 0 by 0 box and produces a zero-width band. textCommandFromPose with the same paint passes the real box. Custom paint converters can define their own fields.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom converters are gated on a built-in units convention
- confidence: sure

## Retained text can crop registered glyphs that extend outside the fixed ink margins
- where: packages/renderer/src/textBounds.ts:34 (textBox)
- scenario: Register an outline face with a decorative initial whose path extends 0.9em to the left of its pen, and draw that initial at 64px in a retained group away from the canvas edge. The outline painter draws the swash, but the box stops at 0.5em to the left plus culling slack, so the retained surface cuts it off.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a fixed advance-cell margin substitutes for glyph ink extents
- confidence: sure

## Texture unregister documentation promises that owned textures stop drawing
- where: packages/renderer/src/textures/registerTexture.ts:126 (unregisterTexture)
- scenario: Unregister the texture handle of a resolved hatch pattern and draw a command that still holds it. The pattern owner revives it during getTexture, so the command keeps drawing even though the public unregisterTexture contract says it draws nothing and warns.
- evidence: read
- severity: low
- fix:
- size: line
- cause: public documentation omits owner revival
- confidence: sure

## Shader warm-up leaves program handles to garbage collection when context loss is unavailable
- where: packages/renderer/src/warmPrograms.ts:30 (start)
- scenario: Run warmPrograms where KHR_parallel_shader_compile is available but WEBGL_lose_context is disabled. Once compilation completes, release does nothing and none of the built program handles are explicitly deleted, leaving GPU cleanup to collection of the temporary context. A partial build failure has the same cleanup gap for earlier programs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown depends solely on an optional extension
- confidence: sure

## A text command builder's result cannot be passed directly to its refill helper in TypeScript
- where: packages/renderer/src/textCommand.ts:47 (textCommandFromRuns)
- scenario: Follow the refill helper's documentation by constructing a command with textCommandFromRuns and passing that result to textCommandFromRunsInto. The constructor always builds a text command, but declares the entire DrawCommand union, so the refill call fails type checking unless the caller adds a cast or narrows the result.
- evidence: read
- severity: low
- fix:
- size: line
- cause: constructor return type is wider than its only result
- confidence: sure

## Files read

packages/renderer/src/retain/tileCull.ts
packages/renderer/src/spriteSheet.ts
packages/renderer/src/state/GroupState.ts
packages/renderer/src/state/colorMatrix.ts
packages/renderer/src/strokeLengths.ts
packages/renderer/src/targetRect.ts
packages/renderer/src/test-seams.ts
packages/renderer/src/textBounds.ts
packages/renderer/src/textCommand.ts
packages/renderer/src/textLayout.ts
packages/renderer/src/textures/registerTexture.ts
packages/renderer/src/warmPrograms.ts
packages/renderer/src/warnOnce.ts

<!-- done: 9 findings, files read: 13 -->
