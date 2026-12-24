## Packed sprites lose mipmap filtering when replacing full-image commands
- where: packages/renderer/src/DrawCommand.ts:272 (SpritesDrawCommand)
- scenario: Replace a run of 128×128 full-bitmap image commands drawn at 16×16 device pixels with packed sprites using source [0, 0, 128, 128]. The image run builds and samples mipmaps in the default auto mode. The packed run always passes false to stageImage and aliases fine detail. The command's equivalence claim needs to state the sampling difference.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: undocumented mipmap exception
- confidence: sure

## Disposing the final WebGL renderer leaves a canvas restore listener attached
- where: packages/renderer/src/WeaselRenderer.ts:187 (dispose)
- scenario: Construct a renderer around a caller-owned canvas and context, then dispose it while the host keeps using the canvas. Its own context-loss watch detaches, but WebGLDevice's anonymous webglcontextrestored callback stays registered after its last renderer releases it and still refreshes extension state on restore. The dispose contract promises to detach context-loss listeners. The device is shared, so cleanup must happen at the last release and restore watching must resume on the next acquire.
- evidence: read
- severity: low
- fix: packages/renderer/src/gpu/webgl/WebGLDevice.ts
- size: design
- cause: shared listener has no release lifecycle
- confidence: sure

## programsReady can report true while a registered WGSL shader is compiling
- where: packages/renderer/src/WeaselRenderer.ts:358 (programsReady)
- scenario: After the built-in programs settle, register a custom WGSL shader and immediately poll programsReady before getCompilationInfo settles, or poll just after a frame starts compiling a WGSL replacement. The query can return true while the custom program is still compiling. A caller gating a capture or redraw on the documented readiness query can proceed while the replacement still draws with the old shader.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: readiness omits custom and pending programs
- confidence: sure

## registerProgram promises a compile error that WebGPU cannot throw synchronously
- where: packages/renderer/src/WeaselRenderer.ts:139 (registerProgram)
- scenario: Use the documented try/catch around renderer.registerProgram to validate a consumer shader on a WebGPU renderer. An invalid WGSL module can return from registerProgram successfully and report the error later through the asynchronous compilation-info callback, so the caller's error handler never receives it. The method's compile-error guidance needs to identify the WebGL-only behavior.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: synchronous WebGL contract stated for both backends
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 4 findings, files read: 3 -->
