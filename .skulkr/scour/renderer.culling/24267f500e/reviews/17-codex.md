## The recursive culling oracle forgets enclosing clips
- where: packages/renderer/src/cullTree.fixture.ts:211 (checkCull)
- scenario: Give the checker a group clipped to x=0–10 in a view spanning x=0–100, with one child at x=5 and another at x=50. A cull that returns the group with only the first child preserves every visible pixel. The recursive check rebuilds its region from the full view, so it marks the second child as required and rejects the result.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: recursion loses the visible region
- confidence: sure

## Pixel-sized markers can grow past the culling margin when the draw snaps their size
- where: packages/renderer/src/cullDrawCommands.ts:85 (cullOne)
- scenario: Register an end marker whose path is a forward rectangle 30 times its size long and twice its size high. Put it on a rightward line ending at screen x = -32, with marker size `{ px: 1 }` and a uniform transform scale of 1.1. The nominal marker bound ends before x = -1, so culling against a view starting at x = 0 drops the command. Drawing uses `quantizeStrokeScale(1, 1.1)`, which snaps the size conversion to scale 1. The marker then extends 33 screen pixels from the endpoint and paints inside the view.
- evidence: read
- severity: low
- fix: packages/renderer/src/paintedBounds.ts, packages/stroke/src/markerReach.ts
- size: function
- cause: fixed slack cannot cover quantization multiplied by marker geometry
- confidence: sure

## Blurring a translucent shadow rounds its RGB before compositing
- where: packages/renderer/src/dropShadow.ts:93 (dropShadowCommand)
- scenario: Draw a large box shadow in `rgb(14.4 0 0 / 0.8)`. A hard shadow uses the supplied red channel and its fully covered premultiplied red is 11.52 on the byte scale. With blur, the innermost opaque layer is filled in `#0e0000` and then composited at 0.8, so the fully covered red is 11.2. Those values round to different bytes on a transparent RGBA8 surface even though the interior should have the same color.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: hex conversion rounds fractional RGB channels
- confidence: sure

## CPU clipping can grow a run past its vertex cap
- where: packages/renderer/src/drawBatch.ts:81 (DrawBatch.wouldOverflow)
- scenario: In a tile bake, draw 8,191 solid rects wholly inside the same convex clip, then a rect with one corner cut off by a slanted clip edge. The staging caller checks four more vertices, which would exactly fill the 32,768-vertex batch. The CPU cut emits a five-vertex fan, pushing the run to 32,769. That one additional vertex doubles the staging array and the GPU buffer capacity for the slot from 32,768 to 65,536 vertices.
- evidence: read
- severity: low
- fix: packages/renderer/src/batchStage.ts, packages/renderer/src/draw/batch.ts
- size: function
- cause: cap checks input vertex count before clipping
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
