## Constant custom marker geometry can exceed its reported reach
- where: packages/stroke/src/markerHeads.ts:255 (markerReach)
- scenario: Register a constant path reaching 10 units along +X, as MarkerCtx explicitly permits, and use it at size 0.5. The placed geometry still reaches 10 units, but the reported reach is 5 for a path along the X axis, so culling and grab bounds can miss the head.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: function
- cause: unit-size measurement assumes homogeneous scaling
- confidence: sure

## Marker geometry discards the origin of a custom polygon
- where: packages/stroke/src/markerHeads.ts:57 (markerShape)
- scenario: Return a polygon with local X coordinates from 0 to 4 and origin x=5 to draw a head offset by five units from its anchor. Placement draws its coordinates from 0 to 4 instead of 5 to 9, while marker reach measures the original path with its origin.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: function
- cause: polygon origin stripped before placement
- confidence: sure

## Marker callbacks receive unresolved screen stroke widths
- where: packages/stroke/src/markerHeads.ts:98 (markerHeads)
- scenario: Register a marker that branches on the numeric resolved width documented by MarkerCtx, then call markerHeads with stroke.width={px: 4} and strokeWidth=2. The callback receives the screen length object and takes the wrong branch even though the resolved width was supplied.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: line
- cause: original stroke passed to geometry callback
- confidence: sure

## A rounded authored corner can receive two mid markers
- where: packages/stroke/src/markerSites.ts:105 (markerSites)
- scenario: Put a dot mid marker on a two-segment elbow and round its single interior anchor. extractPolylines indexes the expanded cut, so the two arc endpoints both pass the authored-anchor test. The stroke gets two dots for its one authored interior vertex.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerHeads.ts
- size: design
- cause: expanded corner anchors mistaken for authored anchors
- confidence: sure

## Fixed-angle heads with insets can float away from the shaft
- where: packages/stroke/src/markerHeads.ts:145 (markerPlacements)
- scenario: Register an arrow-shaped end marker with inset 3, size 4, and fixed angle π/2 on a horizontal line. Its back would meet the shortened line 12 units behind the tip with auto orientation. Placement keeps the auto-oriented tip seat but rotates the back down the vertical axis, so the shortened horizontal shaft stops out in the open.
- evidence: read
- severity: medium
- fix: packages/stroke/src/markerSites.ts
- size: function
- cause: fixed orientation applied after calculating the automatic seat
- confidence: sure

## Negative offsets carve out seams inside overlapping contours
- where: packages/stroke/src/offsetPath.ts:35 (offsetPath)
- scenario: Put clockwise rectangles spanning x=0..100 and x=50..150 at the same y=0..100 in one nonzero path. Shrink that filled region by 5. The bands on the authored edges at x=50 and x=100 remove strips straight through the interior. The shrunken region should still contain (50,50) and (100,50).
- evidence: read
- severity: medium
- fix: packages/stroke/src/offsetPath.ts
- size: function
- cause: erosion band follows authored contours instead of the filled boundary
- confidence: sure

## Round-cap edge queries ignore asymmetric cap centers
- where: packages/stroke/src/strokeEdge.ts:104 (nearestStrokeEdge)
- scenario: Draw a horizontal path ending at (100,0) with constant left=2, right=10 and round caps. The rendered end cap is centered at (100,4) with radius 6. A query at (108,4) lies 2 units outside that cap, but the helper subtracts the right edge distance 10 from hypot(8,4) and reports it inside.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: function
- cause: round-cap radius and center taken from the path-side projection
- confidence: sure

## Stroke-edge queries report ink in dash gaps
- where: packages/stroke/src/strokeEdge.ts:127 (drawnRuns)
- scenario: Give a 100-unit straight stroke width 4, butt caps, and dash [10,10]. A query at (15,0) reports gap -2 and a ribbon side based at (15,0), even though x=15 lies between painted dashes.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: function
- cause: windowed runs never split by dash pattern or phase
- confidence: sure

## Aligned edge queries assign one fill side to an entire crossing contour
- where: packages/stroke/src/strokeEdge.ts:82 (nearestStrokeEdge)
- scenario: Query the inner stroke of a bow tie from (0,0) to (100,100) to (0,100) to (100,0) and close. Each half of its first diagonal has filled ink on an opposite side. The helper returns the same inked side for both halves because it probes only once, so at least one half reports the edge on the unpainted side.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeEdge.ts
- size: design
- cause: constant filled-side assumption across an intersecting contour
- confidence: sure

## Files read

packages/stroke/src/alignedRibbonStroke.ts
packages/stroke/src/index.ts
packages/stroke/src/markerHeads.ts
packages/stroke/src/markerInset.ts
packages/stroke/src/markerSites.ts
packages/stroke/src/offsetPath.ts
packages/stroke/src/pbt.fixture.ts
packages/stroke/src/strokeAtScale.ts
packages/stroke/src/strokeEdge.ts

<!-- done: 9 findings, files read: 9 -->
