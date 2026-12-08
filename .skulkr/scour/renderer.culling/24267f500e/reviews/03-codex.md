## A blurred shadow compounds the opacity of a translucent color
- where: packages/renderer/src/dropShadow.ts:82 (dropShadowCommand)
- scenario: Draw a large box shadow with blur 8 and rgba(0, 0, 0, 0.5). Where all seven paths overlap, each independently blends with the shadow color's alpha multiplied by its layer alpha. The innermost path alone reaches 0.5, and the preceding paths raise the result above 0.5. The requested color should be applied once to the resulting coverage.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color alpha applied before coverage layers composite
- confidence: sure

## A small blurred shadow can lose its fully covered center
- where: packages/renderer/src/dropShadow.ts:63 (dropShadowLayers)
- scenario: A 4 by 4 box with zero spread and blur 8 produces five nonempty layers. The two remaining layers are skipped, including the layer with alpha 1, so the deepest overlap reaches 5/7 despite the documented full interior coverage.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opacity ramp indexed by nominal layers after inner layers disappear
- confidence: sure

## Picking can cull the shape covering the requested device pixel at reduced resolution
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: At DPR 0.25, request an id at CSS (0.1, 0.1). The read rounds out to device pixel (0, 0), which spans CSS [0, 4) on each axis. A picked solid rect from (1.5, 1.5) to (2.5, 2.5) covers the pixel center but misses the cull's fixed one-CSS-pixel slack. The scoped read returns 0 where the full id frame returns the shape's id.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: culling uses the unrounded CSS read region
- confidence: sure

## The culling oracle misses pixels spread past a clip by an outer effect
- where: packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)
- scenario: At DPR 1, an outer effect reaches 30 pixels. Its child clips to x=0..10 and contains another effects group holding a rect with a corner at x=5. With a view at x=20..30, the outer effect can spread that corner into the view after the intermediate clip has done its job. On visiting the inner effect, the oracle replaces the output clips with the intermediate clip, intersects it with the view, and returns false. The property can then accept dropping the whole outer group.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested effect reaches summed under one output clip set
- confidence: sure

## A trailing empty layer gets billed for the closing draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: An instrumented frame emits one batchable rect in span [0, 1), then an empty layer in span [1, 1). Core emits empty spans for layers that produce no commands. The closing flush is charged to the empty layer, so the rect's layer reports zero draws and the empty layer reports one. Appending an empty span should leave the existing attribution intact.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closing flush attributed by last span index
- confidence: sure

## A throwing paint release strands renderer resources after disposal
- where: packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)
- scenario: A custom paint registers a cleanup callback that throws. The paint lifetime runs all callbacks and rethrows, interrupting disposal before built-in programs, textures, buffers, and the batch are freed. The public renderer has already set its disposed flag, so a second dispose cannot finish the job. Cleanup should release the remaining resources before surfacing the error.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: callback error aborts teardown after disposal is latched
- confidence: sure

## A throwing paint release interrupts context restoration
- where: packages/renderer/src/contextResources.ts:111 (ContextResources.restore)
- scenario: The browser restores a lost WebGL context after a custom paint registered a cleanup that throws. The old lifetime closes and rethrows before replacement, so the renderer keeps its old GPU handles and the next frame can attempt to draw with them. The restoration should install the new generation even when a cleanup callback fails.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: callback error aborts rebuilding context resources
- confidence: sure

## Clip-generated vertices can exceed the per-flush batch limit
- where: packages/renderer/src/drawBatch.ts:125 (DrawBatch.pushQuad)
- scenario: In a target using CPU slanted cuts, stage 8,191 quads fully inside a clip, followed by a quad with exactly one corner clipped off. The caller's four-vertex overflow check accepts the last quad, but the cut replaces it with a five-vertex polygon. The next flush uploads 32,769 vertices and can grow a buffer tier and retain that larger allocation despite the 32,768-vertex cap. Mesh cuts can expand by many more vertices in one push.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchStage.ts, packages/renderer/src/draw/batch.ts
- size: function
- cause: capacity check uses the input vertex count before clipping
- confidence: sure

## Readiness ignores a pending id composite program
- where: packages/renderer/src/contextResources.ts:89 (ContextResources.programsReady)
- scenario: On WebGL with background compilation, wait for startup programs, then call renderIds with a read rect outside the canvas. The renderer starts compiling idComposite before the empty read returns and never draws with it. A poll can report true while that compilation is still pending, contrary to the readiness API's promise to include every program started so far.
- evidence: read
- severity: low
- fix:
- size: line
- cause: idComposite omitted from the readiness check
- confidence: sure

## The culling oracle accepts dropping groups that erase existing pixels
- where: packages/renderer/src/cullTree.fixture.ts:121 (paintsInside)
- scenario: Supply an on-screen rect followed by an empty destination-in group. The group must stay because its transparent surface clears the rect across the read area. The oracle checks only whether a child supplies a painted point, so checkCull also accepts output containing only the rect. The generator already includes destination-in and empty child lists.
- evidence: read
- severity: low
- fix:
- size: function
- cause: oracle models child coverage without destination contribution
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts
<!-- done: 10 findings, files read: 7 -->
