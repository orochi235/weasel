## A released WGSL replacement can take over after its source has reverted
- where: packages/renderer/src/shaders/CustomPrograms.ts:114 (settlePending)
- scenario: Draw source A, register replacement B with a release callback, and render once to queue B's compilation. Release B to reveal A before the next frame. If B has finished compiling by that frame, refresh installs B and deletes the working A before reading the registry. It then queues a fresh compile of A and draws the released B until A finishes.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: pending candidates are promoted before checking the current source
- confidence: sure

## A rejected replacement can change where the previous shader is drawn
- where: packages/renderer/src/shaders/CustomPrograms.ts:167 (refresh)
- scenario: Draw a retained group with a GLSL shader that reads raw gl_FragCoord. Replace its source with a fragment shader that omits gl_FragCoord and fails compilation. The renderer keeps the previous program, but paintedBounds.ts consults the replacement source for retention and bounds. The group can now draw the previous shader into an offset surface, shifting its pixel coordinates.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: bounds and retention follow the registered source while rendering follows the installed source
- confidence: sure

## WGSL replacement can discard the working program before pipeline validation
- where: packages/renderer/src/shaders/CustomPrograms.ts:126 (settlePending)
- scenario: Replace a working shader with a WGSL module whose vertex and fragment stages individually compile but disagree on the type carried at a varying location. Module compilation completes successfully, so refresh deletes the old program. The pipeline for the new program fails validation and subsequent draws using it disappear. The previous program should keep drawing when the replacement fails.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: module compilation is treated as successful validation of the draw pipeline
- confidence: sure

## Invalid WGSL replacements are logged twice
- where: packages/renderer/src/shaders/CustomPrograms.ts:123 (settlePending)
- scenario: Replace a working WGSL shader with one that references an undeclared identifier. WgpuProgram logs the module error when the GPU reports it. The next frame catches that same failure and logs it again with the program id. Re-registration promises one error report.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts
- size: function
- cause: both module compilation and replacement settlement report the failure
- confidence: sure

## Batched conic gradients use an undefined angle on their vertical axis
- where: packages/renderer/src/shaders/batchFill.ts:287 (batchFragSrc)
- scenario: Draw an angle-zero conic gradient with its center horizontally aligned to a pixel center. Samples directly above and below the center can give atan a zero second argument, which GLSL ES leaves undefined. They can sample the wrong ramp colors along the axis where the ramp position should be one-quarter or three-quarters.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.ts
- size: line
- cause: two-argument GLSL atan receives a zero x coordinate
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts

<!-- done: 5 findings, files read: 5 -->
