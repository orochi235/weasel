## A displaced paint kind blocks sharing the live override's shader
- where: packages/renderer/src/paintKinds.ts:39 (holdPrograms)
- scenario: Register kind A with shader P, then override A with shader P using different source. Register kind B with the same P source as the live override. The scan still compares B with the displaced A's source and throws, even though replacing P invalidated the displaced source's hold and B agrees with the live shader.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: conflict checks treat displaced program releases as live holds
- confidence: sure

## Disposing a paint override can restore the kind with the wrong shader
- where: packages/renderer/src/paintKinds.ts:93 (registerPaintDrawKind)
- scenario: Register kind A with shader P, override A with different source for P, then register that exact override source through registerProgram. Sharing the current source succeeds. Disposing the override uncovers A before holdPrograms tries to restore P. The independent source holder makes that restore throw, leaving A live with the override shader and the disposer marked done.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.ts
- size: design
- cause: kind stack changes before shader restoration is validated
- confidence: sure

## A shader can use the origin for one coordinate and still be cached with the other coordinate wrong
- where: packages/renderer/src/paintedBounds.ts:94 (glslRawFragPosition)
- scenario: A GLSL fragment uses gl_FragCoord.x - u_fragOrigin.x for a renderer-relative stripe and gl_FragCoord.y for a stripe anchored to the full framebuffer. If its retained group is rasterized into a surface offset vertically, the second stripe moves. Any reference to u_fragOrigin causes holdsRawFragShader to allow retention even though that second read still needs the original framebuffer.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: uniform use anywhere is treated as correction of every fragment-coordinate read
- confidence: sure

## A built-in pattern factory can rasterize the caller's kind instead of its own
- where: packages/renderer/src/patterns/patterns-builtin.ts:39 (hatch), :51 (crosshatch), :63 (dots), :83 (chunks)
- scenario: Pass a stored dots paint with kind 'dots', color, and size to hatch. The variable structurally satisfies HatchParams and can supply a shared color and size without rebuilding an options object. Spreading it after the factory's discriminator produces a dot tile instead of a hatch. The other factories have the same spread order.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/patterns-builtin.ts
- size: line
- cause: option spread overwrites the factory's discriminator
- confidence: sure

## Files read

packages/renderer/src/paintKinds.ts
packages/renderer/src/paintResources.ts
packages/renderer/src/paintScratch.ts
packages/renderer/src/paintToLocalUnits.ts
packages/renderer/src/paintedBounds.ts
packages/renderer/src/patterns-builtin.ts
packages/renderer/src/patterns/commandPaint.ts
packages/renderer/src/patterns/imagePatternId.ts
packages/renderer/src/patterns/index.ts
packages/renderer/src/patterns/patterns-builtin.ts

<!-- done: 4 findings, files read: 10 -->
