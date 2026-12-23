## Program readiness omits registered custom shaders
- where: packages/renderer/src/WeaselRenderer.ts:358 (programsReady)
- scenario: On WebGPU, register a custom shader explicitly and poll readiness before drawing it. Once the built-in programs finish, the poll can answer true while the custom shader's compilation is still pending. The query checks only ContextResources, while CustomPrograms holds both initial compiles and pending replacements.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: readiness checks only one program owner
- confidence: sure

## ID-only WebGPU frames submit a canvas presentation pass
- where: packages/renderer/src/WeaselRenderer.ts:308 (idFrame)
- scenario: Call renderIdsAsync on WebGPU before the first color frame. The cleanup opens and ends a canvas pass, so CanvasTarget allocates canvas attachments and copies their blank color into the presentation texture. After a color frame it copies the previous frame into the presentation texture again. An ID-only read should leave the canvas presentation alone. The cleanup is needed to rebind the default framebuffer on WebGL.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: framebuffer restoration also presents on WebGPU
- confidence: sure

## Packed sprite documentation gives the wrong source origin for a mirrored cell
- where: packages/renderer/src/DrawCommand.ts:291 (SpritesDrawCommand)
- scenario: Convert an atlas cell at x=16 with width=8 from an ImageDrawCommand with flipX to a packed sprite. Keeping the documented source origin and setting sw=-8 samples from x=16 back to x=8, the neighboring cell. drawSprites uses sx and sx+sw as endpoints, so the equivalent mirrored sprite must start at x=24. The same applies to sy and sh.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: signed extent origin undocumented
- confidence: sure

## Rectangular ID reads on a collapsed renderer return NaN coordinates
- where: packages/renderer/src/WeaselRenderer.ts:293 (idFrame)
- scenario: Resize the canvas to zero CSS width while its container is collapsed, then call renderIdsAsync with the zero-size rect used for a point pick. The horizontal scale is 0/0. idReadRect propagates NaN into x and width, and Uint32Array coerces the resulting length to zero. The result should describe an empty drawing with finite coordinates and dimensions.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: scale divides by collapsed CSS dimension
- confidence: sure

## Synchronous shader registration cannot report WebGPU compile failures as documented
- where: packages/renderer/src/WeaselRenderer.ts:140 (registerProgram)
- scenario: Follow the documented try/catch pattern to validate a registered WGSL shader whose fragment body refers to an undeclared identifier. The WebGPU program records WGSL compiler diagnostics later through getCompilationInfo. CustomPrograms registers the module and the call returns before those diagnostics arrive, so the catch never sees ShaderCompileError for the compiler failure.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: synchronous compile error promise documented for asynchronous backend
- confidence: sure

## Files read
packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
