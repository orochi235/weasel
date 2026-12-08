## The culling oracle misses shapes that cover the view without placing vertices in it
- where: packages/renderer/src/cullTree.fixture.ts:131 (paintsInside)
- scenario: An image from (-100, -100) to (100, 100) covers a view from (0, 0) to (10, 10). Every sampled corner lies outside, so the oracle accepts an output that drops the image. A large filled triangle or long stroke crossing the view can evade the assertion the same way.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: vertex containment used in place of geometry intersection
- confidence: sure

## The culling oracle accepts dropping destination-changing groups with no visible children
- where: packages/renderer/src/cullTree.fixture.ts:122 (paintsInside)
- scenario: A destination-in group with an empty child list clears the destination in its composite region. The fixture generates empty lists and destination-in, but the child-only predicate returns false and permits the group to be dropped.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: oracle ignores the group's composite operation
- confidence: sure

## The culling miss test can reject a bound with an indeterminate axis
- where: packages/renderer/src/cullDrawCommands.ts:112 (boxMisses)
- scenario: A caller passes a transform whose X translation is NaN and whose Y translation puts a rectangle entirely below the view. The transformed X extrema are NaN, but the finite Y comparison still rejects it, violating the documented NaN-keeps rule.
- evidence: read
- severity: low
- fix:
- size: line
- cause: independent separation comparisons lack a NaN guard
- confidence: sure

## Culling drops pixels created by an isolated group's alpha bias
- where: packages/renderer/src/cullDrawCommands.ts:64 (cullOne)
- scenario: On a 64-by-64 device-pixel target at DPR 1, an isolated group draws a small rectangle around (20, 20) and applies a color matrix with positive alpha and red biases. Its rounded offscreen surface covers the target, and the composite shader makes even transparent texels visible. Culling for a rectangle around (5, 5) drops the child and then the whole group, erasing pixels the unculled draw produces. An effects group can fail the same way when its geometric bound misses the query but the rounded surface overlaps it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: culling bounds omit transparent texels made visible at composite time
- confidence: sure

## Fixed CSS-pixel slack can miss a device pixel touched by a pick rectangle
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: At DPR 0.25, request an ID read at (0.1, 0.1) with zero width and height. The read includes device pixel (0, 0), whose center is (2, 2) in CSS pixels. A picked rectangle covering CSS coordinates 1.5 through 2.5 on both axes paints that pixel, but the original query grown by one CSS pixel misses the rectangle and drops it.
- evidence: read
- severity: low
- fix: packages/renderer/src/draw/idRender.ts
- size: function
- cause: culling uses the CSS query instead of the device-pixel read footprint
- confidence: sure

## A trailing empty render span gets credit for an earlier span's final draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: Pass a single batchable rectangle, a span [0, 1) for its layer, and a span [1, 1) for an empty final layer. The final flush is charged to the empty layer, leaving the drawn layer at zero draw calls. Removing the empty span attributes the same flush to the drawn layer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closing flush tied to the final span index rather than the last command
- confidence: sure

## A blurred translucent shadow becomes darker than its specified color
- where: packages/renderer/src/dropShadow.ts:80 (dropShadowCommand)
- scenario: Draw a sufficiently large box with a blurred rgba(0, 0, 0, 0.5) shadow. At the center all seven layers overlap, and each source-over pass applies the color's alpha again, resulting in roughly 0.79 alpha instead of 0.5. Switching the blur to zero restores 0.5, even in the flat interior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color opacity applied to each coverage layer instead of the combined shadow
- confidence: sure

## Changing minification re-registers a lost context as a live image consumer
- where: packages/renderer/src/contextResources.ts:136 (setImageMinification)
- scenario: Render an image, lose the context, then change the renderer's image minification setting while it is still lost. The replacement GLImageCache registers itself in the global live-cache set and inherits the lost cache's last drawn record. Image queries again count the lost renderer's previous frame and texture-size limit until restore or disposal.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: cache replacement ignores context loss
- confidence: sure

## A failed quad index-buffer allocation leaks the vertex buffer and batch program
- where: packages/renderer/src/contextResources.ts:99 (uploadQuadGeometry)
- scenario: While constructing a renderer, the GPU creates the batch program and the quad vertex buffer, then fails to create the quad index buffer. The object assignment never completes, the constructor throws, and neither the buffer nor the program is deleted. This can occur on an allocation failure with an externally owned GPU device that survives the rejected renderer construction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resource acquisition has no rollback on constructor failure
- confidence: sure

## Files read

packages/renderer/src/contextResources.ts
packages/renderer/src/cullDrawCommands.ts
packages/renderer/src/cullTree.fixture.ts
packages/renderer/src/draw.ts
packages/renderer/src/drawBatch.ts
packages/renderer/src/drawStream.ts
packages/renderer/src/dropShadow.ts

<!-- done: 9 findings, files read: 7 -->
