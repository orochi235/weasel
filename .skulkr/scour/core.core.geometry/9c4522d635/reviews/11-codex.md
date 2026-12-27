## Polygon pose interpolation leaves the implicit start at the nearer endpoint
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:70 (pathPoseDescriptor.lerp)
- scenario: Animate a polygon whose first command is a line to (10, 0) to the result of translating it 20 units right. Geom supports runs starting at the path origin before the first move. At t=0.25 the line runs from (0, 0) to (15, 0), although both ends should have moved 5 units. At t=0.5 the start jumps to (20, 0). The axes adapter likewise exposes no coordinate for that start.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: implicit start omitted from animated geometry
- confidence: sure

## Group resize drops a surviving sheared edge when an axis collapses
- where: packages/core/src/core/geometry/poseDescriptor.ts:254 (remapRotatedLeaf)
- scenario: Resize a group horizontally to zero width with an unrotated 10-by-10 leaf whose transform is [1, 1, 0, 1]. The leaf's sheared x edge contributes 10 units of vertical extent, so the collapsed image should be 20 units tall. The resize assigns the leaf zero width and keeps only its 10-unit y edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapsed axes measured before the leaf's linear transform
- confidence: sure

## Area picking can treat a custom rectangular pose as packed polygon data
- where: packages/core/src/core/geometry/regionHit.ts:83 (isSilhouettePose)
- scenario: A scene uses rectangular poses with an extra discriminator, e.g. {kind: 'polygon', x: 0, y: 0, width: 100, height: 100}. The auto descriptor accepts this as a box, and the fallback painter can draw it. A lasso overlapping only part of its box reaches the polygon hit kernel with the pose and tries to read its missing command stream instead of using the rectangle outline.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/autoPoseDescriptor.ts
- size: line
- cause: discriminator-only path check diverges from auto dispatch
- confidence: sure

## Area picking ignores a derived outline when the stored pose is a polygon
- where: packages/core/src/core/geometry/regionHit.ts:173 (regionTakes)
- scenario: Use a polygon as a derived mark's placeholder pose, then have derivePath return a different triangle. An intersect lasso over the returned triangle, outside the placeholder, passes the derived bounds check in regionPickQuery but tests the placeholder and misses. The enclosed path also substitutes the placeholder for the supplied outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: pose silhouette always takes precedence over the drawn silhouette
- confidence: sure

## The marquee containment shortcut can select an empty path
- where: packages/core/src/core/geometry/regionHit.ts:134 (regionTakesByBounds)
- scenario: A path-pose mark holds the empty polygon returned by intersecting two disjoint shapes. boundsOfPath reports a zero-size box at (0, 0). A marquee from (-10, -10) to (10, 10) accepts that box without checking the path. The same vertices as a lasso reach polygonIntersectsPath and miss the empty outline.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: function
- cause: contained bounds mistaken for proof of drawable geometry
- confidence: sure

## An enclosed outline can be rejected along an inclusive lasso edge
- where: packages/core/src/core/geometry/regionHit.ts:125 (regionTakesByBounds)
- scenario: A zero-overflow open path runs from (0, 2) to (0, 8), on the left edge of a lasso around (0, 0) to (10, 10). The enclosed test returns false at b.x + b.width <= ab.x before the outline test can apply its inclusive boundary rule.
- evidence: read
- severity: low
- fix:
- size: line
- cause: strict overlap fast rejection also applied to containment
- confidence: sure

## Polygon bounds are reused across different descriptors
- where: packages/core/src/core/geometry/regionHit.ts:96 (regionBoundsOf)
- scenario: Run two hitTestRect queries on the same scene with separate pose descriptors that report different bounds for its polygon pose. The node, pose and data references are unchanged, so the second query uses the first descriptor's cached box and can reject a candidate that its own descriptor's bounds would admit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: omitted descriptor in memo key
- confidence: sure

## Ink extent measurement returns the wrong margins for a flipped box
- where: packages/core/src/core/geometry/inkExtents.ts:23 (inkExtentsBetween)
- scenario: Measure ink around a pose flipped by resizing past its anchor, with x=100 and width=-50, and an outer ink box from x=45 to x=105. The helper reports 55 on the left and right. Each margin is 5, and passing the measured margins to outsetBox grows the pose far beyond the supplied ink box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: assumes ordered endpoints despite signed extents
- confidence: sure

## Intersection misses a marquee that overlaps only the width of a stroke
- where: packages/core/src/core/geometry/regionHit.ts:176 (regionTakes)
- scenario: Draw an unfilled square from (0, 0) to (100, 100) with a centered 20-unit stroke. Drag a marquee over x=92 to 96 and y=40 to 60. It lies entirely in visible stroke ink, but misses the outline's centerline at x=100. The area query uses overflow only for its bounds and then passes the zero-width outline to the intersection kernel.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/hitTestArea.ts
- size: design
- cause: narrow phase discards stroke geometry
- confidence: sure

## Nonuniform path-pose resize does not map the drawn rounded bounds to the target
- where: packages/core/src/core/geometry/pathPoseDescriptor.ts:49 (pathPoseDescriptor.remapBounds)
- scenario: Resize a diamond-shaped polygon pose with rounded corner specs to twice its drawn width and the same height. getBounds measures the expanded corner curves, but remapBounds maps the anchors and redraws the corners using a single radius scaled by sqrt(2). The result differs from the affine image of those curves and its drawn bounds can miss the resize box. The fitPathToRect operation this method mirrors opts into expanding corners for a nonuniform map.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: affine remap uses editable-radius transform mode
- confidence: sure

## Files read

packages/core/src/core/geometry/autoPoseDescriptor.ts
packages/core/src/core/geometry/booleanOfPaths.ts
packages/core/src/core/geometry/circlePose.fixture.ts
packages/core/src/core/geometry/inkExtents.ts
packages/core/src/core/geometry/pathPoseDescriptor.ts
packages/core/src/core/geometry/poseDescriptor.ts
packages/core/src/core/geometry/rectPose.ts
packages/core/src/core/geometry/regionHit.ts
packages/core/src/core/geometry/rotatedRect.ts
packages/core/src/core/geometry/shapeCounts.ts
packages/core/src/core/geometry/targetFrame.ts
packages/core/src/core/geometry/unionBounds.ts
packages/core/src/core/geometry/vec2.ts

<!-- done: 10 findings, files read: 13 -->
