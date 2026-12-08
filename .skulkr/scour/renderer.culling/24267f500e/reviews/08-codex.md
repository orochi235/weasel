## Translucent shadow colors accumulate opacity in the overlapping layers
- where: packages/renderer/src/dropShadow.ts:79 (dropShadowCommand)
- scenario: A blurred box shadow uses rgba(0,0,0,0.5). The innermost fill already contributes alpha 0.5, then source-over with the outer fills beneath it makes the interior darker than the specified color. The layers should build coverage and apply the color's alpha once to that coverage. A hard shadow uses one fill and respects the specified alpha.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: color alpha applied per layer
- confidence: sure

## An empty terminal span gets charged for the preceding layer's draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: One span contains a batchable rectangle and the following span covers the empty range at the end of the command array. No command in the empty span closes the run, but the final flush is charged to it, so the rectangle's span reports zero calls and the empty span reports one.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: closing flush assigned by span position alone
- confidence: sure

## The culling oracle misses polygons and images that contain the viewport
- where: packages/renderer/src/cullTree.fixture.ts:131 (paintsInside)
- scenario: A large image spans a small viewport entirely, with all four corners off-screen. The oracle finds no point inside the view, so checkCull would accept dropping the image although the image covers the entire view. The same hole affects triangles that cross the view with every vertex outside it.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: vertex sampling misses face and edge intersections
- confidence: sure

## ID culling can discard the shape covering the device pixel being read
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: Render at DPR 0.25 and ask renderIds for a zero-size rect at CSS (0.25, 0.25). The read covers device pixel (0, 0), centered at CSS (2, 2). A pickable rectangle spanning CSS (1.5, 1.5) to (2.5, 2.5) covers that center, but the raw query plus the fixed 1 CSS px slack ends at (1.25, 1.25). Culling drops the rectangle and the read returns 0. The same disagreement occurs at DPR 1 for a query with negative extents, where the read preserves one pixel at the start but the culling box is inverted. Culling should use the same snapped pixel footprint as the ID read.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: culling uses the unsnapped CSS query
- confidence: sure

## ID-only frames can retain an unbounded number of offscreen targets
- where: packages/renderer/src/contextResources.ts:167 (startFrame)
- scenario: An offscreen caller repeatedly invokes renderIds while resizing or changing the bounds of an isolated group. Each distinct allocation size leaves a target in the pool, since ID frames borrow and release targets but never run the reclaim step that evicts unused sizes. A nested draw error also leaves its target out on loan across ID calls. The shared frame setup should reclaim these targets for ID-only callers as well.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: pool reclamation lives only in the color-frame path
- confidence: sure

## ID-only frames keep every text-layer upload alive
- where: packages/renderer/src/contextResources.ts:167 (startFrame)
- scenario: An ID-only renderer draws a text layer with a new texts array on each frame, such as a caller rebuilding a changing label. TextLayers holds each array and its instance buffers in a strong Map. Its sweep and serial advance run only at the end of color frames, so the ID frames retain old layers until disposal, even when all caller references are gone.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts, packages/renderer/src/draw/textLayer.ts
- size: function
- cause: text-layer cache aging only runs for color frames
- confidence: sure

## Failed color frames can accumulate transient GPU meshes
- where: packages/renderer/src/contextResources.ts:167 (startFrame)
- scenario: A color render uploads a transient mesh and later throws, for example when it reaches a clipped group beyond the stencil nesting limit. A caller that corrects the scene later or keeps retrying can enter another frame, but startFrame only drains deferred persistent deletes. The throwing render skipped freeTransient, so repeated failures can accumulate fresh uploads until a successful frame or disposal.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: transient cleanup is outside the color-frame finally block
- confidence: sure

## The culling oracle clips an outer effect by an inner group's clip
- where: packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)
- scenario: An outer effect can spread ink 20 pixels. Its child is an ordinary clipped group spanning x=0 through 10, containing an inner effect of zero reach and an image with vertices near x=8. For a view spanning x=15 through 18, the outer effect can spread the clipped result into the view. The oracle stores the inner clip in outer and intersects the final view with it, so it accepts dropping the outer group.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: accumulated effect reach loses clip order
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 8 findings, files read: 7 -->
