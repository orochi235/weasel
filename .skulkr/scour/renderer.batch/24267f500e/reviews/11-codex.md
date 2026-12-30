## Hull clips lose boundaries beyond window coordinate 16,384
- where: packages/renderer/src/batchHull.ts:351 (planesOf)
- scenario: On a WebGL2 device with a 20,000 × 64 single-sampled drawing buffer, use setTarget to put a 1,000 × 64 renderer at x=16,800. Clip a full-tile batch fill with a four-corner SVG polygon whose tile-local x bounds are 200 and 700 and whose y bounds are 8 and 56. Both vertical edges miss the origin packing square, so each becomes an always-inside plane because the viewport center lies between the edges. The batch paints the full width between rows 8 and 56, while the clip should keep only the 500-pixel strip and the stencil polygon still has both edges.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clip.ts
- size: function
- cause: origin packing bounds treated as framebuffer bounds
- confidence: sure

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
