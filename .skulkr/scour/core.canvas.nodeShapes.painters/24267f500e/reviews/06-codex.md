## A zero-width border makes an otherwise unpainted group contribute its clip box
- where: packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:35 (paintsGroupBox)
- scenario: Give an outline-clipping group a 100-by-100 pose, no background, and a border with a solid paint and width 0. Its only child draws within a small part of the clip. The renderer emits no border ink, but `paintsOwn` treats the group as painted and `ownDrawnBoundsOf` contributes the full group box to content bounds. A group with the same children and no border contributes only the clipped child content.
- evidence: read
- severity: low
- fix:
- size: line
- cause: resolved stroke presence used as evidence of visible width
- confidence: sure

## A derived path drops authored fill colors when wrapped as one inherited part
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:91 (partCommand)
- scenario: A derived node declares a white fill and four RGBA anchor colors for a rect. Returning the rect directly paints the colors. Returning `pathFromParts([{ path: rect, fill: INHERIT }])` paints solid white even though the fill and anchor order are identical. The documented `data.vertexColors` should still color the inherited fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multipart command always passes undefined for authored fill colors
- confidence: sure

## Changing a registered marker leaves a cached multipart dash hit region stale
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:52 (dashedPartRegion)
- scenario: Pick a dashed derived part with a custom registered end marker to warm its hit region. Replace that registration under the same key with a wider head, keeping the node, path, stroke and zoom. Painting resolves the wider marker, but picking still uses the old region and misses points on the newly visible head until the frame, stroke or zoom changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dashed-region key omits the marker registry generation
- confidence: sure

## Multipart solid-stroke picking measures local stroke widths in world space
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:190 (partsCover)
- scenario: A derived part is a horizontal line with a solid 4-unit world stroke and the node has a pose transform that stretches y by 4. At zero pick tolerance, a point 6 world units above the midpoint is within the painted 8-unit half-width, but the solid pick branch compares its distance from the transformed outline against the original 2-unit half-width and misses. The dashed branch builds its stroke in the pose frame and accounts for this stretch.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts, packages/core/src/canvas/pickIndex/nodeBroadBox.ts
- size: design
- cause: transformed centerline paired with unchanged local ink reach
- confidence: sure

## SVG image raster requests use the larger view zoom on both axes
- where: packages/core/src/canvas/nodeShapes/imagePainter.ts:60 (IMAGE_PAINTER.paint)
- scenario: At device pixel ratio 1, draw a natural 400-by-100 SVG into a 100-by-100 pose with view scale x=4 and y=1. It occupies 400-by-100 device pixels and needs a natural-size raster. The painter requests 400-by-400 because it uses the largest view scale for both axes. The vector cache uses the largest requested-to-natural ratio and asks for a 1600-by-400 bitmap, sixteen times the pixel area needed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scalar maximum zoom substituted for the two mapped image axes
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts

<!-- done: 5 findings, files read: 6 -->
