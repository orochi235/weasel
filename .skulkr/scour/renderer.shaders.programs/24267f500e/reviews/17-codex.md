## A superseded WebGPU registration can reject even though its caller should be released
- where: packages/renderer/src/shaders/CustomPrograms.ts:147 (settled)
- scenario: Draw program A, start registerProgramAsync for a WGSL replacement B with an invalid fragment shader, then release B's registry entry or replace it with C through the module-level registry before B's asynchronous compilation returns. Leave the canvas idle, as registerProgramAsync permits. CustomPrograms only notices the registry change during refresh, so B's compile failure still rejects the call. The documented result for a replacement superseded or released while waiting is fulfillment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: an async trial only observes source changes at frame refresh
- confidence: sure

## Readiness skips pipelines started by picking with the last rendered shader
- where: packages/renderer/src/shaders/CustomPrograms.ts:327 (programsReady)
- scenario: Render a custom WGSL shader, replace it, and let the candidate pass its trial. Use a tile bake or an ordinary ID frame to advance the current program before the next canvas render, then start an ID read with drawnPrograms enabled. If this is the first ID draw with the old shader, it starts a new pipeline on the presented program. A programsReady call in the same turn can return true while WebGPU still owes that pipeline's answer, despite the readiness contract including every started pipeline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: readiness iterates current and pending programs only
- confidence: sure

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts
packages/renderer/src/shaders/glslInteger.ts

<!-- done: 2 findings, files read: 6 -->
