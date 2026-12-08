## In-place color matrix composition corrupts the product
- where: packages/renderer/src/state/colorMatrix.ts:16 (composeColorMatrix)
- scenario: Compose two red/green channel swaps and use the outer matrix as out. The first output coefficient becomes 1 and is then read while computing the second coefficient, so the first row becomes red plus green instead of red alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: output writes overwrite unread input coefficients
- confidence: sure

## Rotated glyph bounds omit horizontal text decorations
- where: packages/renderer/src/textBounds.ts:36 (textBox)
- scenario: Draw a single underlined 20-unit glyph rotated 180 degrees with 80 units of positive letter spacing. The underline still extends horizontally to the right by the glyph's pen step, while the box rotates that step to the left and extends only 10 units right of the pen. Retained rendering can clip most of the underline, and culling can discard it where the underline alone intersects the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: glyph rotation applied to the decoration extent
- confidence: sure

## Custom text paints receive a zero-sized bounds box
- where: packages/renderer/src/textCommand.ts:153 (resolveRunPaints)
- scenario: Register a paint kind whose conversion maps fractional coordinates to its supplied box and whose paint stores those fractions in custom fields. Build a text command with that paint and explicit width 100 and height 30. The conversion gets width and height zero, collapsing its coordinates, while the same paint through textCommandFromPose receives the actual pose box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bounds detection assumes custom paints expose a units field
- confidence: sure

## A large text layer can throw while collecting retained text dependencies
- where: packages/renderer/src/textBounds.ts:94 (collectTexts)
- scenario: In an application that renders a frequently refilled HUD label, retain a group containing a static text layer with 200,000 individual labels, such as a large map. After the HUD's first refill, the next retained lookup scans the layer and turns all 200,000 array elements into arguments to one push call. Engines with a lower argument limit throw RangeError and abort the frame instead of collecting the commands.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded array spread into a function call
- confidence: sure

## Shader warm-up leaves program cleanup to garbage collection when context loss is unavailable
- where: packages/renderer/src/warmPrograms.ts:30 (start)
- scenario: Start warm-up on a WebGL2 context that exposes KHR_parallel_shader_compile but does not expose WEBGL_lose_context. Once every program reports ready, release does nothing. The temporary context still holds the linked programs and their attached shaders until browser garbage collection, although warm-up has finished and can explicitly delete the programs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup depends entirely on an optional context-loss extension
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

<!-- done: 5 findings, files read: 13 -->
