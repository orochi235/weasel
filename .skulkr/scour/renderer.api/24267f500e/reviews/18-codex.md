## A tiled WebGPU render can overwrite pixels outside its tile
- where: packages/renderer/src/WeaselRenderer.ts:247 (render)
- scenario: Two renderers draw adjacent tiles on one WebGPU canvas, or a caller draws a background into the canvas before invoking a tiled renderer with `clear: false`. Each renderer opens a private CanvasTarget through openWebGPU, and its pass loads that target's own pixels. On the first pass wgpuFrame.open clears the private attachment even with clear disabled. CanvasTarget.finish then copies the whole private frame to the presentation texture, so the second renderer erases the first tile or the caller's background instead of confining its update to its rect.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/gpu/webgpu/wgpuTargets.ts, packages/renderer/src/rendererTypes.ts
- size: design
- cause: private canvas backing stores are presented with a full-surface copy
- confidence: sure

## The documented clip limit omits isolation boundaries
- where: packages/renderer/src/DrawCommand.ts:62 (GroupDrawCommand.clip)
- scenario: Nest eight ordinary clipped groups and the eighth throws. Set isolate on the outer clipped group and the same tree can draw, since the outer clip is applied on the parent attachment and groupEffects resets clipDepth and clipStack on the isolated attachment. The API describes a single nesting limit and promises a throw even for this valid composition.
- evidence: read
- severity: low
- size: line
- cause: clip budget documented for the group tree instead of each target
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 2 findings, files read: 3 -->
