## Dashed derived parts keep stale hit regions after a marker registration changes
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:49 (dashedPartRegion)
- scenario: Pick a dashed derived line whose stroke references a registered end marker, then override that marker with a longer one under the same id. The renderer draws the longer marker, but picks reuse the old region at the same pose and zoom. Disposing the override can leave the reverse mismatch. The cache should follow marker registration changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing marker registry generation in the region key
- confidence: sure

## Solid derived strokes are picked at their untransformed width
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:190 (partsCover)
- scenario: Return a horizontal part with a solid 10-unit centered stroke and set the deriving node's pose transform to [1, 0, 0, 3]. At unit zoom the line paints 15 units on each side, but a point 10 units from its centerline misses with zero tolerance. The same stroke with a long dash covering the point uses the transformed region and hits.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: transformed centerline paired with local stroke reach
- confidence: sure

## Dashed inner strokes keep stale hit regions after the default open-fill policy changes
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:49 (dashedPartRegion)
- scenario: Pick the inside edge of a derived open triangle with a dashed inner stroke, no fill, and no explicit openFill. Under the 'close' default the stroke region intersects the triangle's implied interior. After setDefaultOpenFill('none'), that interior disappears and the inner stroke paints nothing. Picking at the same pose and zoom still uses the old region.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing open-fill policy in the region key
- confidence: sure

## One filled derived part makes the interiors of its hollow siblings marquee-selectable
- where: packages/core/src/canvas/nodeShapes/derivedPainter.ts:161 (partsInk)
- scenario: Return a filled rect and a distant stroke-only rect from pathFromParts. An intersect marquee entirely inside the hollow rect selects the node although the marquee meets no outline or fill. The marquee reads one filled flag for the combined silhouette, while point picking checks each part in its own paint.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: design
- cause: one fill flag gates all parts in area selection
- confidence: sure

## A zero-width group border makes a clipping group count as visible content
- where: packages/core/src/canvas/nodeShapes/groupBoxPainter.ts:32 (paintsGroupBox)
- scenario: Give an otherwise unpainted clipping group a solid border with width 0. The renderer draws no border, but paintsGroupBox returns true, so contentBoxes.ownBoxOf includes the full group box. The clipped children can occupy only a small corner while the group's invisible box still contributes to content bounds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: border resolution accepts a stroke whose width draws nothing
- confidence: sure

## Animated trim can move a marker outside the reported path bounds
- where: packages/core/src/canvas/nodeShapes/pathPainter.ts:53 (PATH_PAINTER.drawnBounds)
- scenario: Give the path M0 0 L100 0 L100 100 a thin stroke with an end marker that extends 30 units back along its tangent and has no inset. The untrimmed marker stays near x=100. Animate the trim end to 5% of the path and the marker now extends back to x=-20. The reported drawn bounds still measure the marker only in its untrimmed and authored positions, so the selection box can exclude visible marker ink. Derived paths use the same stroke measurement and can fail the same way.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/strokedBounds.ts
- size: function
- cause: marker bounds sampled only at authored endpoints
- confidence: sure

## A solid stroke's end marker expands the grab zone along the entire shaft
- where: packages/core/src/canvas/nodeShapes/nodePaint.ts:35 (inkReach)
- scenario: Add a wide end marker to a 1-unit stroke on a 200-unit line. A click 10 units beside the middle hits because inkReach adds the end marker's radius to the whole line's outset, and inkCovers applies that reach all along the path. The click is outside both the shaft and the marker even with ordinary pointer slop. A dashed stroke using the geometric region restricts that extra reach to the marker.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/pickOutline.ts
- size: function
- cause: conservative marker reach used as the shaft's precise hit radius
- confidence: sure

## Unequal view zoom can make SVG images rasterize far above their drawn size
- where: packages/core/src/canvas/nodeShapes/imagePainter.ts:60 (IMAGE_PAINTER.paint)
- scenario: At device pixel ratio 1, display a square SVG in a 10-by-100 pose with view scale { x: 10, y: 1 }. The image covers 100 by 100 device pixels, but the painter passes a 100-by-1000 raster request because pixelScale is the larger view axis. A square source can consequently decode into a raster two or three power-of-two buckets larger on each axis, costing decode time and bitmap cache space. The image renderer measures the two transformed axes separately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum view scale applied to both bitmap axes
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/derivedPainter.ts
packages/core/src/canvas/nodeShapes/groupBoxPainter.ts
packages/core/src/canvas/nodeShapes/imagePainter.ts
packages/core/src/canvas/nodeShapes/memo.ts
packages/core/src/canvas/nodeShapes/nodePaint.ts
packages/core/src/canvas/nodeShapes/pathPainter.ts

<!-- done: 8 findings, files read: 6 -->
