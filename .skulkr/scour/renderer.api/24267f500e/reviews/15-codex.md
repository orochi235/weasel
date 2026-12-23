## The renderer can size its viewport and id buffer one pixel larger than its canvas
- where: packages/renderer/src/WeaselRenderer.ts:148 (deviceRect)
- scenario: Create or resize a canvas-owned renderer to 82.5 CSS pixels wide at DPR 1.4. The product is 115.49999999999999. The constructor and resize use sizeCanvas, which rounds this to 115, while deviceRect rounds the near-tie to 116. The viewport and the id buffer cover 116 columns, so the rightmost id column has no corresponding canvas pixel, and the canvas clips the last column rather than fitting the drawing to its actual width.
- evidence: read
- severity: medium
- fix: packages/renderer/src/targetRect.ts
- size: line
- cause: different rounding rules for canvas allocation and the drawing rect
- confidence: sure

## The pick-id contract promises coverage for custom shaders that cannot write ids
- where: packages/renderer/src/DrawCommand.ts:147 (GroupDrawCommand.pickId)
- scenario: Put an opaque custom shader using a complete WGSL module with a single color output under pickId 12 and draw it over a tagged shape. The shader draws color, but its entry point is not adapted to emit an id, so picking can return the shape underneath instead of 12. The pickId documentation promises ids for the pixels custom shaders paint without stating the shader restriction.
- evidence: read
- severity: medium
- fix: docs/guide/content/reference/04-drawing/01-draw-commands.md
- size: line
- cause: the pick-id contract omits unsupported shader entry points
- confidence: sure

## Canvas readback promises the previous frame on WebGL contexts that discard it
- where: packages/renderer/src/WeaselRenderer.ts:283 (readPixels)
- scenario: Supply a stencil-enabled WebGL2 context with the default preserveDrawingBuffer false, draw a frame, let the browser present it, then call readPixels or readPixelsSync to sample a visible pixel. The GPU helper warns and reads the discarded buffer, which can return transparent black instead of the documented last-frame color. The API documentation omits the preservation requirement for readback after presentation.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/02-the-renderer.md
- size: line
- cause: last-frame readback documentation omits drawing-buffer preservation
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
