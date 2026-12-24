## Marker-only picks accept points in empty space around the head
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:93 (headsCover)
- scenario: Register a circular end marker centered on its anchor with its own solid fill and put it on an unfilled horizontal path with no ribbon paint. At zero tolerance the grab radius uses the hypotenuse of the dot's bounding box, so points just outside the circular edge still pick the path.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: marker reach used as hit geometry
- confidence: sure

## Picks on transformed undashed strokes measure world width instead of local width
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:56 (inkCovers)
- scenario: Stretch an unfilled outlined path vertically by 3 through its pose frame, with an ordinary centered world-width stroke of 4. On a horizontal portion, a point 4 world units past the centerline is visible ink but misses the 2-unit grab radius. The renderer builds the ribbon before stretching it and draws out to 6 units.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: local width tested against transformed outline
- confidence: sure

## Marker-only trim picks remeasure the trim after applying the frame
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:53 (inkCovers)
- scenario: Give an open path with equal horizontal and vertical legs a marker-only end stroke using a zero-inset marker with its own fill, trim to halfway, and stretch the horizontal axis by 3. The renderer places the head at the bend. Picking invokes markerPlacements on the already stretched path, putting its hit target two-thirds along the horizontal leg instead.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts, packages/core/src/canvas/nodeShapes/derivedPainter.ts
- size: design
- cause: marker pick discards local trim measurement
- confidence: sure

## A marker that inherits missing ribbon paint remains pickable
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:89 (headsCover)
- scenario: On an unfilled open data.path, specify markerEnd 'dot' and omit stroke.paint. The dot's fill resolves to the absent ribbon paint, so the renderer emits no draw. The endpoint remains pickable because placement and reach are calculated without resolving the marker's paint.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/NodeShape.ts
- size: function
- cause: marker placement treated as visible ink
- confidence: sure

## Large markers widen the pick target along the entire undashed ribbon
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:57 (inkCovers)
- scenario: On an unfilled 400-unit straight path with a painted width-2 ribbon and a size-10 end arrow, a point 15 units off the middle picks the path. The head reach is included in the outset tested against every segment, even though the only ink near the middle is the narrow ribbon.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/nodePaint.ts
- size: function
- cause: endpoint marker reach added to ribbon reach
- confidence: sure

## Rotating an aligned dashed rectangle changes its pick pattern
- where: packages/core/src/canvas/nodeShapes/pickOutline.ts:70 (dashedInkCovers)
- scenario: Rotate an unfilled rectangular shape with a width-20 outer stroke and dash pattern [10, 30]. The renderer continues to dash the expanded rectangle in its local frame, starting 10 units before the original corner. The picker first converts the rectangle to a polygon, and inverse mapping preserves that polygon type, so its stroke region starts dashing at the original corner and clips a double-width ribbon. Visible dashes and gaps disagree with the hit region.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/strokeRegion.ts
- size: function
- cause: rectangle alignment fast path lost during frame round trip
- confidence: sure

## Drawn bounds miss the leading edge of an outer-aligned rectangular dash
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:32 (strokedBounds)
- scenario: Use a 100 by 100 rect as data.path with an outer width-20 butt stroke and dash pattern [10, 1000]. The first dash on the rendered shifted rectangle starts at x = -10. The bounds routine measures a centered double-width ribbon along the original rectangle, whose first dash starts at x = 0, and unioning the original pose box still leaves the visible dash outside the left bound.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/strokedBounds.ts
- size: function
- cause: unconditional double-width measurement for outer alignment
- confidence: sure

## Animated trim can move marker ink outside the reported drawn bounds
- where: packages/core/src/canvas/nodeShapes/strokedBounds.ts:252 (drawnStrokeBounds)
- scenario: Use an open path that runs right across the top of its box, down, and then back left along the bottom, with a painted butt stroke and an end arrow. Animate trim.end so the arrow travels along the top run. The arrow then extends above the top ribbon edge, while drawn bounds only measure the arrow on the bottom run at the original endpoint and any authored trim position.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/nodeShapes/strokedBounds.ts
- size: function
- cause: only static marker placements measured
- confidence: sure

## Files read

packages/core/src/canvas/nodeShapes/pathPosePainter.ts
packages/core/src/canvas/nodeShapes/pickOutline.ts
packages/core/src/canvas/nodeShapes/poseBox.ts
packages/core/src/canvas/nodeShapes/rectFallbackPainter.ts
packages/core/src/canvas/nodeShapes/shapePainter.ts
packages/core/src/canvas/nodeShapes/strokedBounds.ts

<!-- done: 8 findings, files read: 6 -->
