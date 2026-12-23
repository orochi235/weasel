## Failed context restoration leaves new GPU resources allocated
- where: packages/renderer/src/contextResources.ts:160 (restore)
- scenario: After a WebGL context comes back, the replacement batch program and quad buffers allocate successfully, then white-texture allocation throws. The catch abandons only the image cache, leaving the new program, quad and batch allocated in a renderer marked lost even though the WebGL context is live. Restoration should release the resources allocated during that failed attempt.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restoration rebuilds in place without rollback
- confidence: sure

## Batches crossing span boundaries are charged to the wrong span
- where: packages/renderer/src/drawStream.ts:30 (drawStream)
- scenario: Render batched solid rectangles from one timed layer followed by a registered shader command in another timed layer. Shader dispatch flushes the rectangles before its own draw. The rectangle layer reports zero GPU calls and the shader layer is charged for both draws, even though the spans are meant to account for those layers separately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling counters at span boundaries without accounting for staged work
- confidence: sure

## Positive spread rounds shadows differently for visually identical pill boxes
- where: packages/renderer/src/dropShadow.ts:53 (dropShadowLayers)
- scenario: A 100 by 10 pill has the same outline with radius 5 or radius 999 because roundRectPath clamps the radius. Give both a hard shadow with spread 20. The first shadow radius is about 16.56, while the second clamps to 25 and produces a semicircular end. The CSS-style spread calculation should use the box's effective corner radius in both cases.
- evidence: read
- severity: low
- fix:
- size: line
- cause: spread applied before normalizing the box radius
- confidence: sure

## Culling can use a replacement shader's bounds while the renderer still draws the old shader
- where: packages/renderer/src/cullDrawCommands.ts:69 (cullOne)
- scenario: Draw a retained or effected group containing a custom vertex shader that places visible geometry independently of its command's offscreen bounds. Re-register the program with the default vertex stage and a fragment shader that fails to compile. Normal layer culling calls cullDrawCommands without a program lookup, so commandBox reads the new source and drops the group using the offscreen quad bounds. CustomPrograms keeps drawing the last successful program after a failed replacement, so the group would still paint in the view and should survive.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts, packages/core/src/canvas/sceneViewRender.ts, packages/core/src/canvas/buildSceneLayer.ts, packages/core/src/canvas/layerSample.ts
- size: design
- cause: registry source used as a proxy for the installed program
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/deviceScale.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 4 findings, files read: 8 -->
