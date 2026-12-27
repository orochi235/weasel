## Picking can use a replacement shader before it appears on the canvas
- where: packages/renderer/src/WeaselRenderer.ts:335 (idFrame)
- scenario: On WebGL, render a tagged shader that paints opaque pixels, re-register its source with a transparent output and call the renderer's documented registerProgram precompile method before the next render. A renderIds call with drawnPrograms: true now reports 0 on the still-visible opaque pixels. registerProgram installs the replacement immediately in CustomPrograms, and idFrame only skips refresh of that already-updated registry. A default id frame or a tile bake between the replacement and the drawnPrograms query can also advance the same registry without updating the canvas.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: compiled program state doubles as the last presented frame's state
- confidence: sure

## The shader command contract promises overrides that picking replaces
- where: packages/renderer/src/DrawCommand.ts:331 (ShaderDrawCommand)
- scenario: A WGSL fragment uses the documented kit id uniform and a command supplies a type-correct four-component u_weaselId override. In an id render inside a tagged group, drawShader writes that override, then drawTriangles calls idDrawn and overwrites it with the group's id and threshold. u_weaselIdMap follows the same ordering. The command documentation says its values are written last and replace the kit values.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uniform precedence documentation omits the id draw setup
- confidence: sure

## WebGPU target documentation says moving a target erases pixels it leaves behind
- where: packages/renderer/src/WeaselRenderer.ts:180 (setTarget)
- scenario: Render an opaque mark on the left side of a canvas using one WebGPU renderer, then set a right-side target and render another frame. The left mark survives, contrary to the documented statement that everything outside the rect is replaced. FrameEncoder opens with a load for a partial clear, clears only the scissor and presents the entire persistent CanvasTarget attachment.
- evidence: read
- severity: low
- fix:
- size: line
- cause: presentation coverage is mistaken for clear coverage
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
