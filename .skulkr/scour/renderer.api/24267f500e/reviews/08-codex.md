## The group composite documentation omits source-out from the operators that erase uncovered pixels
- where: packages/renderer/src/DrawCommand.ts:92 (GroupDrawCommand.composite)
- scenario: A layer uses `source-out` to place a small shape over a partially transparent backdrop. The documented list of operators that erase the surroundings omits this operator. Its destination factor is zero, and `effectsWindow` uses `leavesUncovered` to composite over the entire enclosing window. The API should tell callers that source-out erases the surroundings too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete operator list
- confidence: sure

## programsReady can report completion while a registered WebGPU shader is compiling
- where: packages/renderer/src/WeaselRenderer.ts:358 (programsReady)
- scenario: After the built-in programs settle, a caller pre-registers a custom WGSL shader and polls `programsReady()` before drawing. WebGPU's shader compilation information arrives asynchronously, but the readiness check only walks `ContextResources`. It can answer true while the custom module is still compiling. The same omission applies to pending replacements, whose previous shader can still draw after the API reports everything ready.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: readiness excludes the custom program registry
- confidence: sure

## Alternating paint and picking evicts each frame's effect buffers
- where: packages/renderer/src/WeaselRenderer.ts:297 (idFrame)
- scenario: An interactive canvas paints a blurred group each animation frame and asks for a pixel's id after each paint. The color frame uses color-only effect targets, and the id frame uses targets with id attachments. Both call `reclaim` on the same pool, which clears all used flags and deletes targets with flags still clear. Each pass therefore deletes the other pass's targets before their next use, forcing repeated render-target allocations even at a fixed size.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared pool aging across different frame kinds
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
