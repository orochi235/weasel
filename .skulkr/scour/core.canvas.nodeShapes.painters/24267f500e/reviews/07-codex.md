## Dashed derived parts keep stale pick geometry after a marker registration changes
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:49 (dashedPartRegion)
- scenario: Pick a dashed derived line whose stroke names a custom end marker before registering that marker. Register the marker with a head that extends away from the line, then hover over the head. Paint and the broad-phase pick index respond to the marker registry change, but the narrow-phase check reuses the region built without the head. Disposing the registration can likewise leave old head geometry grabbable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dashed region cache key omits the marker registry generation
- confidence: sure

## Solid derived strokes are picked at their local width after the pose stretches them
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:190 (partsCover)
- scenario: Give a derived part a horizontal line with a solid 4-unit stroke and a node pose transform of [1, 0, 0, 4]. At view scale 1 with zero pick tolerance, a point 6 units perpendicular to the middle of the framed line is inside its painted 16-unit ribbon. The pick tests the framed centerline with a 2-unit reach and misses the visible stroke.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transforms the outline but measures world-sized ink in the untransformed frame
- confidence: sure

## Resizing a beveled path can put visible fill outside its cull and pick boxes
- where: packages/core/src/canvas/nodeShapes/pathPainter.ts:47 (PATH_PAINTER.bounds)
- scenario: Make a filled triangle from (0, 50), (100, 0), and (100, 100), with a 20-unit bevel only at the left tip. Resize its pose to one quarter of the original height with its width and top-left held fixed. The fit uses the original beveled bounds, but the transformed path redraws the bevel with a mean-scaled radius of 10. Its actual left edge is about 8 units left of the pose. A viewport showing only that strip can cull the entire node, and the pick broad phase can reject points there because this painter also declares no silhouette overflow.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/pathInWorld.ts
- size: design
- cause: assumes pathInPoseBox preserves the mapped bounds when it redraws corner specs after a nonuniform resize
- confidence: sure

## A zero-width group border makes an empty clipping group count as painted
- where: packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:32 (paintsGroupBox)
- scenario: Give a clipping group no background and a solid border with width 0, for example when animating a border away. The renderer draws no border, but paintsOwn and ownDrawnBoundsOf report the group's entire pose as its own painted box. Content bounds and chrome can include empty space up to the clip's edges, where the same group with its border unset contributes only its visible children.
- evidence: read
- severity: low
- fix:
- size: function
- cause: uses paint declaration presence without checking whether the stroke draws
- confidence: sure

## A solid derived stroke with an arrowhead is grabbable far from the arrowhead
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:190 (partsCover)
- scenario: Give a 100-unit horizontal derived line a 2-unit solid stroke and a large arrow marker at its end. Hover well off the body's midpoint, within the marker's reach but far from the marker itself. The whole line uses the arrowhead's reach as extra stroke radius, so empty space beside the body selects it. Adding a dash switches to a region check that places the head at its actual end.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: a bound on marker reach substitutes for hit-testing the marker at its placement
- confidence: sure

## Changing the default open-fill policy leaves dashed derived strokes pickable under the old policy
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:49 (dashedPartRegion)
- scenario: Hover over a dash on an open triangular derived part with an inner-aligned stroke, no fill, and no explicit openFill. With the default set to close, its triangular interior clips the ribbon. Switch the default to none with setDefaultOpenFill. The renderer discards the interior and the inner stroke disappears, but the cached dash region still accepts the same point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: dashed region cache key omits the default open-fill policy
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts

<!-- done: 6 findings, files read: 6 -->
