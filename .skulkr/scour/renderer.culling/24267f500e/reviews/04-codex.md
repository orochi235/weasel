## A throwing paint release interrupts renderer disposal and context restoration
- where: packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)
- scenario: A registered paint's onRelease callback throws while a renderer on a caller-owned GL context is disposed. The error skips deletion of the programs, textures and batch buffers that follow release(), and WeaselRenderer has already marked itself disposed so another dispose cannot finish cleanup. The same callback at line 111 stops context restoration before the replacement resources are built. Both paths should complete their resource transitions even if they subsequently report the callback error.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: design
- cause: release errors escape before mandatory lifecycle work
- confidence: sure

## ID culling can drop geometry that covers the requested device pixel
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: At dpr 0.25, request IDs at CSS point (0.1, 1) with a zero-size rect. The readback includes device pixel (0, 0), centered at CSS (2, 2), but a pickable rect spanning x=1.5..2.5 and y=1.5..2.5 is dropped by the fixed one-CSS-pixel expansion. The read should return its ID.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: culling uses the unrounded CSS query instead of the device-pixel read window
- confidence: sure

## The culling oracle misses filled shapes that cover the view without a vertex inside it
- where: packages/renderer/src/cullTree.fixture.ts:86 (painted)
- scenario: A filled rectangle from (-50, -50) to (50, 50) entirely covers a view from (0, 0) to (10, 10). Every tessellation vertex lies outside the view, so checkCull accepts an output that drops the rectangle despite its visible fill. The oracle should require a survivor when a filled triangle overlaps the view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertex containment substitutes for triangle intersection
- confidence: sure

## The culling oracle permits deletion of an empty destination-in group
- where: packages/renderer/src/cullTree.fixture.ts:122 (paintsInside)
- scenario: A visible fill is followed by an empty destination-in group. Dropping the group leaves the fill visible, whereas an empty source under destination-in clears the covered destination. The oracle only checks the group's children and accepts the deletion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the oracle ignores destination-changing composites
- confidence: sure

## Surface-group culling can erase pixels made visible by an alpha bias
- where: packages/renderer/src/cullDrawCommands.ts:68 (cullOne)
- scenario: On a 100×100 canvas, isolate a small fill at x=2..4 and give its group a color matrix with a positive alpha bias. The compositor applies that bias even to transparent texels in the offscreen surface, whose width is rounded up to 64 device pixels. A query around x=20 can therefore see the group, but the cull removes its only child and then the group. The effects/retain whole-group test likewise uses the children's bound rather than the potentially visible composite footprint.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: function
- cause: culling bounds source geometry without accounting for a composite that creates alpha
- confidence: sure

## A failed child draw leaves a stencil clip active on a shared target
- where: packages/renderer/src/draw.ts:74 (drawGroup)
- scenario: A caller clears a shared target once, then renders with clear disabled for several co-tenants. A paint extension throws under a stencil-backed clip after its bit has been written. The child loop exits before leaveClip, and the frame's finally only ends the pass. A subsequent co-tenant draw in the same shared frame can reuse that clip bit and paint through the stale region. The group should unwind the clip or the failed frame should clear the stencil it touched.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: clip teardown only runs on successful dispatch
- confidence: sure

## Clipping can grow a batch past its staging cap
- where: packages/renderer/src/drawBatch.ts:81 (DrawBatch.wouldOverflow)
- scenario: Inside an effects target that permits slanted CPU cuts, stage 8,191 fully contained solid rects and then a rect with one corner clipped by a diagonal plane. The four-vertex preflight passes at exactly 32,768 vertices, but the clipped last rect has five vertices, so the run exceeds the cap and can require the next size of staging buffer. Clipped meshes can expand beyond their preflight too.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/batch.ts, packages/renderer/src/batchStage.ts
- size: design
- cause: capacity preflight excludes clip output
- confidence: sure

## An empty trailing span gets charged for an earlier layer's final draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: Render one batchable rectangle with a scene span [0, 1) and an empty overlay span [1, 1), a shape emitted by the layer stack when a layer produces no commands. The scene receives zero draw calls and the empty overlay receives one, solely because it is the last span. The final flush should belong to the scene span that reaches the end with commands.
- evidence: read
- severity: low
- fix:
- size: line
- cause: final-flush attribution uses the last span index instead of the last command
- confidence: sure

## Translucent shadow colors become too opaque where blur layers overlap
- where: packages/renderer/src/dropShadow.ts:82 (dropShadowCommand)
- scenario: Draw a large box shadow in rgba(0, 0, 0, 0.5). With blur 0, its interior alpha is 0.5. With blur 8, all seven layers overlap in the center, each using the color's alpha times its layer alpha, and source-over blending produces roughly 0.79 alpha there. Blur should soften the edge while preserving the specified interior opacity.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color alpha is multiplied into each overlapping layer instead of the combined coverage
- confidence: sure

## The culling oracle applies an inner clip to the output of an outer effect
- where: packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)
- scenario: At dpr 1, an outer effect shifts a fill from x=22..24 to x=2..4, within a view at x=0..10. Between the outer effect and an inner zero-reach effect is a clip at x=20..30 that admits the fill. Entering the inner effect replaces the outer clip list with the intermediate clip. The oracle then intersects that clip with the final view and accepts dropping the outer group, even though the outer effect acts after that clip and brings the fill into view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested effects overwrite the clips associated with accumulated reach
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
