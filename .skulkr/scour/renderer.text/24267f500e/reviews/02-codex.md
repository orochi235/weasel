## In-place color matrix composition corrupts unread coefficients

- where: packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)
- scenario: Compose an outer identity matrix and an inner red/green swap into the outer matrix. Writing the first coefficient changes the outer row's leading 1 to 0 before the second coefficient reads it, so the red output channel is lost. The public helper accepts an output array and gives no non-aliasing restriction.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: output writes alias live input
- confidence: sure

## Bounds gradients keep the dimensions measured before an asynchronous font loads

- where: packages/renderer/src/textCommand.ts:164 (paintsResolved)
- scenario: Create and retain a plain text command for “Hello” with a horizontal bounds gradient and no explicit width while its first font is still loading. The initial layout skips the run for lack of metrics, so both gradient endpoints are mapped to the same x. When the registry gains the face, draw-time layout gains glyphs, but the paint has already been replaced with a local gradient and stays collapsed.
- evidence: read
- severity: medium
- fix: packages/renderer/src/textLayout.ts, packages/renderer/src/draw/text.ts
- size: design
- cause: layout-dependent paint baked before font generation settles
- confidence: sure

## Auto-direction paragraphs can fall on both sides of their measured paint box

- where: packages/renderer/src/textCommand.ts:179 (textBoxOf)
- scenario: With bidi enabled, use align "start", no width or maxWidth, and one English paragraph followed by one Arabic paragraph with a horizontal bounds gradient. The first line starts at x and extends right, while the second ends at x and extends left. The box begins at the leftmost line but extends only by the longest individual line width. It should span both sides of the anchor, so the right end of the English line loses part of the gradient range.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: minimum line origin paired with maximum individual line width
- confidence: sure

## Retained text bounds can cut off glyphs with large ink overhangs

- where: packages/renderer/src/textBounds.ts:34 (textBox)
- scenario: Register a bitmap display face with a swash whose visible glyph extends an em to the left of its pen, then draw it in a retained group. The renderer emits the quad using the face's xoffset, while the retained surface starts only half an em left of the pen plus cull slack. At a large font size the visible swash is clipped by the retained surface, although the same glyph is whole when drawn directly.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: fixed ink margins used in place of known glyph extents
- confidence: sure

## A large text layer can throw while collecting retained text refills

- where: packages/renderer/src/textBounds.ts:94 (collectTexts)
- scenario: Retain a text layer containing several hundred thousand short line commands in a code or log view. Once any command has been refilled anywhere in the process, latestTextRefillIn walks the layer. Spreading all its texts into one push exceeds the JavaScript engine's call argument limit and aborts drawing, even if no command in that layer has ever been refilled.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: unbounded array spread into function arguments
- confidence: sure

## Tile culling uses horizontal device scale for vertical bounds

- where: packages/renderer/src/retain/tileCull.ts:28 (boxTree)
- scenario: A 50.4 by 1600 CSS pixel renderer at DPR 1 has a 50 by 1600 backing rect. Retain a group with filled rectangles near y=0 and y=1500 so its surface spans the y=1024 tile seam. An additional rectangle at y=1025 through y=1027 draws entirely into the second tile under the frame projection. The tile tree scales both coordinates by 50/50.4, putting that rectangle's bottom at about device y=1020 even with cull slack. Only the first tile dispatches it, and its scissor discards the whole rectangle.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/retained.ts, packages/renderer/src/retain/contentBounds.ts
- size: design
- cause: scalar device conversion for independently rounded viewport axes
- confidence: sure

## Independently specified fractional tile edges can leave a one-pixel gap

- where: packages/renderer/src/targetRect.ts:16 (deviceRectFor)
- scenario: At DPR 1.25, place one renderer at CSS x=0.1 with width 64.3 and its neighbor at x=64.4. The first computes its right edge as 80.49999999999999 device pixels and rounds to 80. The second computes its left edge as 80.5 and rounds to 81. A device pixel belongs to neither renderer despite the shared CSS edge.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: floating-point addition crosses a rounding tie
- confidence: sure

## Warm-up relies on an optional extension to delete its linked programs

- where: packages/renderer/src/warmPrograms.ts:30 (start)
- scenario: On a WebGL2 context with KHR_parallel_shader_compile but without WEBGL_lose_context, warm-up builds its programs and finishes polling. Its sole cleanup operation is an optional call to lose the context, so the linked programs are never explicitly deleted and GPU allocation survives until the temporary context is collected.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: no explicit program deletion fallback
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
