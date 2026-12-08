## Composing a color matrix into the inner matrix corrupts the result
- where: packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)
- scenario: Use two red/green swap matrices and pass the inner matrix as the output. The composition should be identity. The first output row overwrites the inner red row with [1, 0, 0, 0, 0]. The second output row then reads that overwritten row and also becomes [1, 0, 0, 0, 0], so the result sends red to both channels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: output may alias inputs that are still being read
- confidence: sure

## A fresh retained draw can reuse a culled group with stale opacity
- where: packages/renderer/src/retain/tileCull.ts:76 (culledCopy)
- scenario: Draw a retained group containing an ordinary group with one rectangle in each of two tiles. Change the inner group's alpha from 1 to 0.25 and supply the retained parent with a fresh children array containing that group. The fresh array invalidates the retained surface, but each tile keeping the same rectangle reuses its old shallow copy and draws at full opacity. The new surface should reflect the new alpha.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: culled copies are keyed only by group identity and surviving child identities
- confidence: sure

## Independently authored adjacent tiles can round a shared edge to different pixels
- where: packages/renderer/src/targetRect.ts:16 (deviceRectFor)
- scenario: At DPR 1.875, a tile starting at CSS x=0.1 with width 0.7 rounds its right edge to device x=1 because 0.1 + 0.7 is below 0.8 in floating point. Its neighbor starting at CSS x=0.8 rounds its left edge to device x=2. The shared edge should produce the same coordinate for both scissor rectangles.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an independently specified origin and a computed edge straddle a rounding tie
- confidence: sure

## Rotated glyph bounds miss underline pixels that remain horizontal
- where: packages/renderer/src/textBounds.ts:36 (textBox)
- scenario: Draw a 40-unit underlined glyph rotated 90 degrees with 100 units of letter spacing in a retained group. The underline extends horizontally to the glyph's full pen step. The bound rotates that step into the vertical direction and reaches only 60 units to the right of the pen, cutting off the rest of the underline when the retained surface is sized or culled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: decorations and glyphs use different geometry but share a rotated approximation
- confidence: sure

## A large text layer can throw during unrelated retained-group invalidation
- where: packages/renderer/src/textBounds.ts:94 (collectTexts)
- scenario: After any text command is refilled anywhere in the module, draw a retained group containing one text layer with 200,000 commands, such as a large log split into one command per entry. Collecting its texts passes all the commands as function arguments to Array.push, exceeding browser argument limits and throwing a RangeError. The collection should handle the whole layer.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an unbounded array spread into a function call
- confidence: sure

## A bounds-relative custom text paint can receive a zero-size box
- where: packages/renderer/src/textCommand.ts:153 (resolveRunPaints)
- scenario: Register a custom paint with a toLocalUnits hook that maps a normalized point onto its box, and use that paint for text with an explicit 100-by-40 alignment box. A custom paint can use its own coordinate fields and omit the built-in units property. The hook then receives zero width and height, collapsing the point to the origin, while the pose builder passes the requested dimensions to the same hook.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: box calculation is gated on a built-in paint field that extension hooks need not use
- confidence: sure

## Infinite alignment width gives geometry to layout but invalid coordinates to a bounds gradient
- where: packages/renderer/src/textCommand.ts:170 (textBoxOf)
- scenario: Give textCommandFromRuns an explicit width of Infinity, centered text, and a horizontal bounds gradient from x=0 to x=1. Layout treats infinite alignment width as an instruction to center the line about its own midpoint. The gradient mapper uses Infinity as the box width and computes NaN and Infinity for its endpoints. It should use measured text geometry when the width is unbounded.
- evidence: read
- severity: low
- fix:
- size: line
- cause: only maxWidth is checked for finiteness
- confidence: sure

## The text command builder's return type prevents direct use of its in-place refill API
- where: packages/renderer/src/textCommand.ts:47 (textCommandFromRuns)
- scenario: In TypeScript, assign textCommandFromRuns(0, 0, [{ text: 'A' }]) to cmd and pass cmd to textCommandFromRunsInto as its documentation describes. The call fails type checking because the builder returns the full DrawCommand union while the refill requires TextDrawCommand. The builder always produces a text command, so its result should be directly accepted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: builder exposes a wider return type than it can produce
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

<!-- done: 8 findings, files read: 13 -->
