## Culling drops paths moved into view by a registered paint's vertex shader
- where: packages/renderer/src/cullDrawCommands.ts:84 (cullOne)
- scenario: Register a path paint with the documented custom vertex stage in PaintDrawSlots.programs and have it translate its rectangle 100 pixels left. A rectangle authored at x=110 paints at x=10 when drawn normally, but a cull for x=0 through 30 tests its original path hull and drops it. The displaced rectangle should remain. The same assumption affects the path contribution to the bound of an enclosing effects or retained group.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: path bounds assume paint shaders preserve vertex positions
- confidence: sure

## Pixel-sized marker tips can extend past the culling margin after width quantization
- where: packages/renderer/src/cullDrawCommands.ts:86 (cullOne)
- scenario: On a rightward line, use an end marker with a 20-unit-long, 0.2-unit-high rectangular `drawing` and size `{ px: 10 }`. At uniform zoom 1.011, put its endpoint at screen x=-201.5 and center the marker vertically on a pixel. The nominal marker reach is about 200 CSS pixels, so the path misses a view starting at x=0 even with the one-pixel margin. `resolveStrokeLengths` snaps the marker's scale to 1, so the actual tip reaches x=0.7 and covers the first pixel center.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts, packages/stroke/src/markerReach.ts
- size: function
- cause: marker reach measured without the drawing scale's quantization
- confidence: sure

## A paint release that disposes the renderer during restoration can resurrect GPU resources
- where: packages/renderer/src/contextResources.ts:174 (ContextResources.restore)
- scenario: A registered paint adds a resources.onRelease callback that disposes its renderer when it retires the paint. A WebGL restore invokes the callback synchronously. Disposal detaches the renderer and frees its current state, then restore continues and creates new programs, quad buffers and the white texture. Later disposal returns early because the renderer is already disposed, leaving the new allocations on a caller-owned context.
- evidence: read
- severity: low
- fix: packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: restore continues after a reentrant dispose
- confidence: sure

## The culling oracle accepts in-place changes to its input
- where: packages/renderer/src/cullTree.fixture.ts:196 (checkCull)
- scenario: If culling removes a visible child by splicing the original children array and returns the original group, the property test passes the now-modified tree to checkCull. The comparison sees identical objects, and paintsInside only sees the remaining children. The test can accept the lost visible child even though it promises to detect dropped paint and input changes.
- evidence: read
- severity: low
- fix: packages/renderer/src/cullDrawCommands.pbt.test.ts
- size: function
- cause: oracle reads the same mutable objects after culling
- confidence: sure

## Blurring a translucent shadow changes its peak alpha under an enclosing color matrix
- where: packages/renderer/src/dropShadow.ts:96 (dropShadowCommand)
- scenario: Draw a black shadow with color alpha 0.3 inside a group whose color matrix sets alpha to 0.5. With blur 0, the solid paint enters the matrix at alpha 0.3 and the center comes out at 0.5. With blur 8 on the same large box, the opaque interior enters the matrix at alpha 1 and the shadow group's 0.3 opacity is multiplied afterward, leaving the center at 0.15. The shadow color's alpha should be subject to the same enclosing matrix for either blur setting.
- evidence: read
- severity: low
- size: design
- cause: blurred shadow stores paint alpha as post-matrix group opacity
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

<!-- done: 5 findings, files read: 8 -->
