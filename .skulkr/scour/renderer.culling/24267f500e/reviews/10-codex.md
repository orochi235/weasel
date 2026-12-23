## Empty bounds prevent culling groups whose clip excludes all their paint
- where: packages/renderer/src/cullDrawCommands.ts:122 (boxMisses)
- scenario: Put an offscreen image in a retained group whose rectangular clip is wholly disjoint from the image. commandBox returns the canonical empty box after intersecting the two bounds. The infinity sum becomes NaN, so the cull keeps the group. The group has a known empty intersection and should be culled before retained rendering is attempted.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: empty sentinel treated as an unknown bound
- confidence: sure

## Effect culling uses horizontal device scale for vertical reach
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: Read a small ID rectangle in a 10 × 10 CSS-pixel target at DPR 1.95 with target origin (0, 0.27). Rounding the edges yields a 20 × 19 device-pixel target. An effect that shifts pixels down exactly 60 device pixels has a vertical reach of 31.58 CSS pixels, but culling allows only 30 plus one pixel of slack. A source edge 31.3 CSS pixels above the read rectangle is culled although the shifted output can enter it and claim the group's pick ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: scalar device scale passed into anisotropic bounds
- confidence: likely

## The culling oracle counts paint outside rotated rectangular clips as required
- where: packages/renderer/src/cullTree.fixture.ts:163 (paintsInside)
- scenario: Rotate a clipped group so its square clip is a diamond, then place a small image and the view together in a corner of the diamond's axis-aligned bounding box, wholly outside the diamond. This is within the generator's transforms, clips and image geometry. The rendered image has no visible pixels, but the oracle intersects the view with the clip's bounding box and marks the group as required. A cull that correctly rejects the group using the actual clip would fail the property test.
- evidence: read
- severity: low
- fix: packages/renderer/src/cullDrawCommands.pbt.test.ts
- size: function
- cause: enclosing clip bounds used as proof of coverage
- confidence: sure

## Failed context restoration leaves the next frame holding old GPU handles
- where: packages/renderer/src/contextResources.ts:159 (restore)
- scenario: On WebGL restoration, let the restored device rebuild the batch program and allocate the quad vertex buffer, then fail to allocate the index buffer. uploadQuadGeometry deletes the new vertex buffer and throws. The context-loss watcher has already cleared its lost flag, while the resource bundle still holds the previous context's quad, DrawBatch and white texture. The next render is allowed to proceed with those invalid handles mixed with rebuilt resources.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/contextLoss.ts
- size: design
- cause: restoration replaces resources incrementally before it succeeds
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
