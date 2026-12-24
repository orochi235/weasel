## programsReady ignores custom shader compilation
- where: packages/renderer/src/WeaselRenderer.ts:358 (programsReady)
- scenario: Once the built-ins are ready, register a custom WGSL program through the renderer and immediately poll readiness. WGSL compilation can still be pending, including a pending replacement for an existing program, but the poll returns true because it only asks ContextResources. The public readiness query should cover the custom programs the renderer started too.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: function
- cause: readiness checks only built-in resources
- confidence: sure

## A shared-canvas shader can paint a different mask in the pick pass
- where: packages/renderer/src/WeaselRenderer.ts:300 (idFrame)
- scenario: Place a renderer in a right-hand tile starting at device x=200. Draw a shader in a pickable group that discards fragments with gl_FragCoord.x below 200. Those fragments survive in render(), but renderIds() starts the shader's framebuffer coordinates at zero and discards them in a tile narrower than 200 px. Picking should reproduce visible coverage or explicitly document and expose the coordinate restriction on pickable shaders.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: design
- cause: tile-local offscreen framebuffer shifts raw fragment coordinates
- confidence: sure

## Packed full-image sprites skip the mipmaps used by equivalent image commands
- where: packages/renderer/src/DrawCommand.ts:272 (SpritesDrawCommand)
- scenario: With default image minification, draw an entire 512 × 512 checkerboard bitmap into a 64 × 64 quad. ImageDrawCommand generates and samples mipmaps, but packing the same source and destination into SpritesDrawCommand forces the no-mipmap sampler and can alias. The command promises the same picture as a run of image commands, while the renderer options explicitly specify the sprites exception.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: sprite equivalence documentation omits minification exception
- confidence: sure

## WebGPU shader warm-up cannot report compile errors as documented
- where: packages/renderer/src/WeaselRenderer.ts:133 (registerProgram)
- scenario: Register WGSL with valid bindings and an invalid expression, then wrap renderer.registerProgram(handle) in try/catch as the method describes. The call returns before getCompilationInfo reports the error, so the catch never receives the ShaderCompileError. The async backend needs a documented error-reporting contract.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: synchronous WebGL compilation contract documented for asynchronous WGSL compilation
- confidence: sure

## An ID query starts a canvas presentation pass on WebGPU
- where: packages/renderer/src/WeaselRenderer.ts:308 (idFrame)
- scenario: On a fresh WebGPU renderer, call renderIdsAsync before the first color render, or after a resize before redrawing. The finally block opens a canvas pass, which allocates new canvas color attachments and copies their pixels to the presentation texture. The ID-only call should leave the canvas alone and should not establish a color frame for readPixels.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: WebGL framebuffer rebinding performed through a WebGPU presentation pass
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 5 findings, files read: 3 -->
