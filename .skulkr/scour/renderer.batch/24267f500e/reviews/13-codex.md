## Offscreen hull edges can disagree with the stencil after viewport clipping

- where: packages/renderer/src/batchHull.ts:344 (planesOf)
- scenario: On a single-sample backend that clips stencil triangles to the viewport before subpixel snapping, use a triangular group clip with window-space corners (-1, 0), (10, 1), and (10, 10). The lower edge passes through the pixel center (4.5, 0.5), which the hull rejects under its negative-x tie rule. The stencil triangle acquires a vertex at (0, 1/11) when clipped to the left of the viewport. On a four-bit subpixel grid this becomes (0, 1/16), moving the lower edge below the same sample and admitting it. Batched children and children drawn through the stencil can therefore disagree at the clip boundary.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/clip.ts
- size: design
- cause: edge equations use the original snapped endpoints even where the rasterizer can generate a new endpoint
- confidence: likely

## Files read

packages/renderer/src/batchClip.ts
packages/renderer/src/batchHull.ts
packages/renderer/src/batchStage.ts
packages/renderer/src/contextLoss.ts

<!-- done: 1 findings, files read: 4 -->
