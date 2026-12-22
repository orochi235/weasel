## A failed paint loader stays failed when its override is removed
- where: packages/renderer/src/paintKinds.ts:178 (registerPaintDrawKindLoader)
- scenario: Warm a lazy kind while its dynamic import fails, register an override, then dispose the override. The original loader has no disposer because it never landed, so its cached rejected promise survives. The next warm rejects with the old error without calling the loader again, despite the documented reload on uncovering.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.loaders.test.ts
- size: function
- cause: reset gated on successful registration
- confidence: sure

## Warming a mix of loadable and unknown kinds can leave an unhandled rejection
- where: packages/renderer/src/paintKinds.ts:261 (warmPaintKinds)
- scenario: Call and catch warmPaintKinds(['lazy-kind', 'misspelled-kind']) when the declared lazy kind's dynamic import rejects. The first id starts a load and the second returns a separate rejected promise before Promise.all attaches to the first. Catching the returned error still leaves the import failure unhandled.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintKinds.loaders.test.ts
- size: function
- cause: early return after starting unobserved loads
- confidence: sure

## A comment mentioning the GLSL fragment origin can shift shader output inside an effect surface
- where: packages/renderer/src/paintedBounds.ts:93 (glslRawFragPosition)
- scenario: A shader uses gl_FragCoord for a screen-aligned grid and has a comment such as "// TODO use u_fragOrigin". The comment makes both bounds and raw-fragment checks treat it as origin-aware. A retained group can then cache it in a surface whose corner differs from the drawing buffer's, shifting the grid phase.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/contentBounds.shader.test.ts
- size: function
- cause: fragment-origin detection scans comments
- confidence: sure

## A standalone WGSL fragment can bypass the raw-position check
- where: packages/renderer/src/paintedBounds.ts:98 (wgslRawFragPosition)
- scenario: Register a WGSL program with its own entry points, as registerProgram supports, and read a fragment parameter declared as `@builtin(position) pixel: vec4f` to draw a screen-aligned grid. There is no `.position` access. holdsRawFragShader returns false, so the retained draw path can place the shader in a surface with a different origin and shift the pattern.
- evidence: read
- severity: medium
- fix: packages/renderer/src/retain/contentBounds.shader.test.ts
- size: function
- cause: assumes fragment position always comes from Varyings.position
- confidence: likely

## Tile creation documents an incomplete null contract
- where: packages/renderer/src/patterns/index.ts:28 (createTilePattern)
- scenario: Supply a tile size of 0.4, the fractional case exercised by rasterizeTile.test.ts. Even with a working OffscreenCanvas and 2D context, createTilePattern returns null because the size rounds to zero. A caller following the documented "only" condition would attribute that result to unavailable canvas support.
- evidence: read
- severity: low
- fix:
- size: line
- cause: return documentation omits size rejection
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

<!-- done: 5 findings, files read: 10 -->
