## A throwing paint cleanup interrupts renderer disposal
- where: packages/renderer/src/contextResources.ts:146 (ContextResources.dispose)
- scenario: A registered paint's onRelease callback throws during disposal on a shared live WebGL context. The paint-resource owner runs its callbacks and rethrows, and disposal exits before freeing the programs, image textures, quad, batch buffers and white texture. Built-in cleanup should finish even if the error is propagated.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: teardown stops at extension callback error
- confidence: sure

## A throwing paint cleanup prevents context restoration
- where: packages/renderer/src/contextResources.ts:111 (ContextResources.restore)
- scenario: A registered paint cleanup throws when a lost WebGL context is restored. The restore handler exits before making a fresh paint-resource owner or rebuilding GPU resources, leaving subsequent rendering without a rebuilt context generation.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.ts
- size: function
- cause: restoration gates reconstruction on extension cleanup
- confidence: sure

## The culling oracle misses shapes that cover the view with every vertex outside
- where: packages/renderer/src/cullTree.fixture.ts:86 (painted)
- scenario: An image quad spans (0, 0) to (100, 100) and the view spans (40, 40) to (60, 60). All four sampled corners miss, so checkCull accepts an output that dropped the whole image even though every pixel in the view should be painted. Mesh triangles with edges crossing the view have the same blind spot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: corner and vertex sampling in place of intersection
- confidence: sure

## The culling oracle accepts removal of empty destination-clearing groups
- where: packages/renderer/src/cullTree.fixture.ts:121 (paintsInside)
- scenario: A generated destination-in group with no children follows a visible sibling. Its empty source can clear the destination throughout the view, but children.some returns false, so checkCull would accept dropping the group.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination changes inferred solely from child geometry
- confidence: sure

## Nested effects overwrite the oracle's earlier clip stage
- where: packages/renderer/src/cullTree.fixture.ts:119 (paintsInside)
- scenario: An outer effect reaches 40 pixels into the view from a plain clipped group 20 pixels away. An inner effect and an image both lie inside that clip. The inner effect assigns the intervening clip to outer, then the oracle intersects it with the view and declares that nothing must stay. The outer effect runs after the intervening clip and can spread the clipped result into the view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: summed effect reaches share one output clip stage
- confidence: sure

## Culling can remove an isolated group's visible transparent-pixel tint
- where: packages/renderer/src/cullDrawCommands.ts:67 (cullOne)
- scenario: In a 128-by-128 frame, an isolated group's only child is a small rect at (20, 20), and its color matrix adds red and positive alpha to transparent input. The composite shader applies that bias throughout the effect surface, whose sides round up to 64 device pixels. Culling to a view near (40, 40) removes the rect and drops its group even though the uncropped composite colors those pixels.
- evidence: read
- severity: medium
- fix: packages/renderer/src/paintedBounds.ts
- size: design
- cause: isolated output assumed to occupy child geometry only
- confidence: sure

## A fixed CSS-pixel cull pad misses ID pixels on low-resolution surfaces
- where: packages/renderer/src/cullDrawCommands.ts:40 (cullDrawCommands)
- scenario: At DPR 0.25, renderIds for a point at (3.75, 3.75) reads device pixel (0, 0), centered at CSS (2, 2). A pickable filled rect from (1.75, 1.75) to (2.25, 2.25) paints that pixel in a full-frame read, but culling around the requested point with one CSS pixel of slack drops the rect and the partial read returns 0.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/idRender.ts
- size: line
- cause: cull rectangle omits the rounded device-pixel read footprint
- confidence: sure

## Translucent shadow colors become more opaque as blur increases
- where: packages/renderer/src/dropShadow.ts:78 (dropShadowCommand)
- scenario: Draw a large box shadow in rgba(0, 0, 0, 0.5). Its hard-edged center has alpha 0.5, but the blurred center blends seven layers that each apply the color's 0.5 alpha separately. The innermost layer alone is already 0.5, so overlap produces a center more opaque than the input color. The coverage layers should build the falloff before the shadow color's opacity is applied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: color alpha applied separately to each coverage layer
- confidence: sure

## A trailing empty span is charged for another span's final draw
- where: packages/renderer/src/drawStream.ts:23 (drawStream)
- scenario: Render a single batchable rect with ordered spans [0, 1) for the rect and [1, 1) for an empty trailing layer. The empty layer dispatches nothing, yet the closing flush runs inside its timer and gives it the draw call. Removing the empty span credits the rect's span for the same draw.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closing flush attributed to last declared span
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
