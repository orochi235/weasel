## ID readback can use a replacement shader before it reaches the canvas
- where: packages/renderer/src/WeaselRenderer.ts:335 (idFrame)
- scenario: On WebGL, render a pickable custom shader whose original fragment fills a quad, replace its source with one that discards half of it, and await renderer.registerProgramAsync before rendering again. Calling renderIds with drawnPrograms: true now reports no id on that half even though the last canvas frame still shows the original quad. The flag skips refresh, but explicit registration has already replaced the source in CustomPrograms. An intervening default id frame or tile bake can also refresh the same registry before the next canvas frame.
- evidence: read
- severity: medium
- fix: packages/renderer/src/shaders/CustomPrograms.ts
- size: design
- cause: current compiled sources stand in for last canvas frame sources
- confidence: sure

## The shader command documents ID uniforms as overridable, but the ID draw overwrites them
- where: packages/renderer/src/DrawCommand.ts:331 (ShaderDrawCommand)
- scenario: Supply `u_weaselId` in a WGSL shader command's uniforms and draw that command inside a group with pickId: 7 in renderIdsAsync. The custom uniform write runs first. drawTriangles then calls idDrawn, which rewrites the value to the group's ID channels and the frame's alpha threshold before the GPU draw. A shader reading kit.weaselId therefore sees the group value despite the documented override order. The same ordering applies to u_weaselIdMap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uniform write order documented without the ID draw step
- confidence: sure

## The readiness documentation promises more than first registration checks on WebGPU
- where: packages/renderer/src/WeaselRenderer.ts:413 (programsReady)
- scenario: Register a first WGSL program with a valid shader module whose custom vertex output cannot link to its fragment input, then await registerProgramAsync as the programsReady comment directs. The promise resolves after module validation, and programsReady can return true because no render pipeline has been started. The first draw creates the pipeline, which the GPU refuses. The comment's instruction to await registration to know the program draws is false for first registration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: module validation described as draw validation
- confidence: sure

## Files read

packages/renderer/src/DrawCommand.ts
packages/renderer/src/WeaselRenderer.ts
packages/renderer/src/batchBuffers.ts

<!-- done: 3 findings, files read: 3 -->
