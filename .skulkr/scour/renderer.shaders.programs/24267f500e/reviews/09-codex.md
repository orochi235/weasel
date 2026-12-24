## A superseded asynchronous shader can replace the last working program
- where: packages/renderer/src/shaders/CustomPrograms.ts:143 (refresh)
- scenario: On WebGPU, A is drawing and replacement B finishes compiling after the caller registers C but before the next refresh. Refresh installs B and deletes A before it reads the current registration. If C is still compiling or fails, B draws even though it was superseded before it ever drew. A should stay active until C compiles successfully.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.test.ts
- size: function
- cause: pending promotion precedes source reconciliation
- confidence: sure

## WebGPU hot reload deletes the working shader before pipeline validation
- where: packages/renderer/src/shaders/CustomPrograms.ts:126 (settlePending)
- scenario: Replace a working WebGPU shader with a complete WGSL module whose vertex stage emits a float at location 0 and whose fragment stage expects a vec2f at that location. Each stage can compile, but they cannot link into a render pipeline together. Once module compilation succeeds, refresh deletes the working program. WebGPU later refuses the replacement pipeline and the draw disappears. The working pipeline should remain available when the replacement cannot link for that draw.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgpuProgram.ts, packages/renderer/src/gpu/webgpu/WebGPUDevice.ts
- size: design
- cause: module compilation treated as pipeline validation
- confidence: likely

## Failed hot reload can let a raw-coordinate shader draw into retained tiles
- where: packages/renderer/src/shaders/CustomPrograms.ts:168 (refresh)
- scenario: A WebGL shader reads gl_FragCoord without the origin uniform, so a retained group draws it directly. Hot reload replaces the source with a broken shader that no longer reads gl_FragCoord. Refresh correctly preserves the old executable, but holdsRawFragShader classifies the new registry source and admits the group to retention. The old shader now shows a pattern shifted by the tile origin. Retention eligibility should follow the executable that actually draws.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/renderer/src/draw/retained.ts
- size: design
- cause: source classification diverges from active executable
- confidence: sure

## Unresolved shader IDs accumulate for the lifetime of the renderer
- where: packages/renderer/src/shaders/CustomPrograms.ts:182 (ensure)
- scenario: A long-lived preview renders shader commands for successive documents with distinct effect IDs whose shader extensions are unavailable. Each miss adds an ID to skipped even if the draw was outside a retained group or the document and all its surfaces have since been evicted. With no successful registration for those IDs or other program invalidation, the set keeps growing. Miss tracking should expire when no retained output can depend on it.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/RetainedSurfaces.ts
- size: design
- cause: missing IDs tracked independently of surface lifetime
- confidence: sure

## A vertical axis through a conic gradient uses undefined GLSL angle math
- where: packages/renderer/src/shaders/batchFill.ts:287 (batchFragSrc)
- scenario: Draw a zero-angle conic gradient centered at x=50.5 in a one-device-pixel-per-CSS-pixel render with pixel centers at half-integers. Fragments on that column have gradient-space x=0. GLSL ES leaves atan(y, x) undefined there, so the upward and downward rays lack a portable color even away from the center. They should sample the quarter-turn and three-quarter-turn positions.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/batchFill.test.ts
- size: line
- cause: unguarded zero second argument to atan
- confidence: likely

## Files read

packages/renderer/src/shaders/CustomPrograms.ts
packages/renderer/src/shaders/ShaderProgram.ts
packages/renderer/src/shaders/batchFill.ts
packages/renderer/src/shaders/builtinPrograms.ts
packages/renderer/src/shaders/customPrelude.ts

<!-- done: 5 findings, files read: 5 -->
