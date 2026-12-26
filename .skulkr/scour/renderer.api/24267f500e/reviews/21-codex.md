## The clip nesting limit is documented as applying across render targets
- where: packages/renderer/src/DrawCommand.ts:59 (GroupDrawCommand.clip)
- scenario: Put seven clipped groups inside a clipped isolated group. The type documentation says the eighth nested clip throws. The isolated group's clip is on the parent target, and groupEffects.ts resets both clipDepth and clipStack before drawing its children, so all seven inner clips fit and the frame draws. The limit applies separately on each render target.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/01-draw-commands.md
- size: line
- cause: target-local stencil budget documented as a tree-depth limit
- confidence: sure

## Shader command documentation omits a renderer-owned fragment-origin uniform
- where: packages/renderer/src/DrawCommand.ts:314 (ShaderDrawCommand)
- scenario: A GLSL shader author follows the command's list of reserved uniforms and chooses `u_fragOriginTop` for a custom top-origin offset. When a command omits that custom value, the documented zero default becomes the renderer's tile origin instead. When it supplies a value, customShader.ts writes it after setFragmentOrigin, overriding the kit value. The reserved-name instructions should cover the top-origin uniform too.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts
- size: line
- cause: incomplete list of renderer-owned uniforms
- confidence: sure

## Lost devices leave baked tiles counted as live
- where: packages/renderer/src/WeaselRenderer.ts:123 (constructor)
- scenario: Bake a tile, record `tiles.generation`, and lose the device while keeping the renderer mounted. `tiles.bake` now returns null, but `tiles.count` and `tiles.bytes` still account for the old handles and `tiles.generation` stays the same. The WebGL loss callback only updates ContextResources and leaves the tile pool until restoration. WebGPU has no restoration callback, so the stale bookkeeping persists until disposal. RendererTiles documents a generation change on loss so tile holders can invalidate their handles.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/TileTextures.ts, packages/renderer/src/gpu/webgpu/deviceLoss.ts
- size: function
- cause: tile invalidation is tied to restoration
- confidence: sure

## Async shader registration can resolve before a WebGPU replacement is rejected
- where: packages/renderer/src/WeaselRenderer.ts:153 (registerProgramAsync)
- scenario: Draw with a valid WGSL program, then replace it with valid WGSL whose vertex output and fragment input have incompatible types at the same location. A caller awaiting registerProgramAsync in a try/catch can see success. WgpuProgram.settled awaits module compilation, while matching the replacement to the predecessor's render pipelines is a separate asynchronous trial. The trial can then reject and leave the old program active. The API should tell callers that the promise covers module compilation and that pipeline acceptance is checked separately.
- evidence: read
- severity: low
- fix: docs/guide/content/reference/04-drawing/02-the-renderer.md
- size: line
- cause: module compilation and pipeline validation share one documented promise
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts
<!-- done: 4 findings, files read: 3 -->
