## Closed spiro solves with two points omit their return segment
- where: packages/geom/src/paths/spiro.ts:244 (solveSpiro)
- scenario: Solve two distinct points with closed=true. The solver returns only the forward segment, although its contract says a closed curve includes a segment from the last point to the first. A caller consuming the solved segments directly gets an open run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: closure disabled for two points
- confidence: sure

## Empty spiro paths cannot be read back
- where: packages/geom/src/paths/spiroPath.ts:142 (spiroContoursOf)
- scenario: spiroToPath([]) produces an empty polygon and an empty anchor mapping. Passing that polygon, an empty kind list and the returned mapping into spiroContoursOf returns null even though the mapping describes every contour and anchor in the path.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty mappings rejected unconditionally
- confidence: sure

## Scaling an implicit-start path can move its unmoved start
- where: packages/geom/src/paths/transformPath.ts:82 (transformPolygon)
- scenario: Transform an origin-free command stream consisting of L10000 0 by [2,0,0,2,0,0]. Its implicit start should remain (0,0), but the missing translation makes start undefined. Auto-origin then picks (20000,0) from the sole explicit point, and the output draws from (20000,0) to itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: auto-origin allowed to replace a zero implicit start
- confidence: sure

## Affine translation can erase fractional geometry before rebasing
- where: packages/geom/src/paths/transformPath.ts:79 (transformPolygon)
- scenario: Apply [1,0,0,1,10000000000000000,0] to an origin-free M0 0 L1 0 polygon. The two x coordinates become equal in Float64 before the output origin is subtracted. Keeping the translation in the origin would let the stored offsets remain 0 and 1, as on the existing-origin branch. The same loss affects translatePath through its large-translation fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: world coordinates rounded before rebasing
- confidence: sure

## Tween endpoints drop drawable dots
- where: packages/geom/src/paths/tweenPaths.ts:56 (prepareTween)
- scenario: Tween from M5 5 L5 5 to M15 5 L15 5. A round-capped stroke can draw each input as a dot, but the default cubic conversion drops both zero-length lines, leaving no contours at either endpoint or in between.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cubic conversion omits drawable zero-length contours
- confidence: sure

## Splitting a path treats leading close commands as a separate subpath
- where: packages/geom/src/paths/splitSubpaths.ts:47 (placeSubpaths)
- scenario: A command stream starts with Z followed by M0 0 L10 0. The first M triggers an emit of the leading Z, so splitSubpaths returns two entries for a path with one subpath. A standalone close starts and closes no contour, as splitByClosure already accounts for.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slice boundaries ignore whether a contour opened
- confidence: sure

## Spiro mappings can point past the anchors after float32 rounding
- where: packages/geom/src/paths/spiroPath.ts:100 (contourAnchors)
- scenario: Use a closed contour beginning at (100,100) and ending at (100.000001,100) with a right point and a curved incoming segment. The double coordinates differ, so contourAnchors records a separate index for the last point. Float32 rounds both positions to (100,100), so pathToAnchors folds the incoming curve's endpoint into the first anchor. spiroContoursOf rejects the resulting mapping.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor folding decided before coordinate quantization
- confidence: sure

## Deleting a split anchor changes cubics with a stationary endpoint
- where: packages/geom/src/paths/spanFit.ts:57 (fitCubicThroughDeletion)
- scenario: Split the cubic with controls (0,0), (0,0), (0,10), (10,10) halfway and delete the inserted anchor. The documented reconstruction requires a first control at (0,0), but startTangent returns a unit vector along +y and the least-squares helper enforces a positive handle length for the nonzero chord, producing a different curve.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fitted handles cannot reproduce a zero endpoint handle
- confidence: sure

## Curvature targeting can return a distance the tug cannot draw
- where: packages/geom/src/paths/tugPathEnd.ts:106 (lengthToward)
- scenario: Target a point one quarter turn ahead on the end's curvature circle with near equal to one full circumference. The inverse chooses one and a quarter turns, but tugPathEnd caps the extension at one turn and lands back at the old endpoint. A quarter turn reaches the target exactly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inverse angle selection ignores the forward extension limit
- confidence: sure

## Open-to-closed tweens snap the stroke seam shut halfway through
- where: packages/geom/src/paths/tweenPaths.ts:231 (lerpContour)
- scenario: Tween an open line from (0,0) to (100,0) into a closed triangle starting at (0,0), with autoAlign disabled. The interpolated tail is still 50 units from the start at t=0.5, but flipping the closed flag adds a 50-unit closing stroke in one frame. A closing segment whose geometry interpolates from zero extent would let the seam grow continuously.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: closure is switched independently of endpoint interpolation
- confidence: sure

## Files read

packages/geom/src/paths/snipPath.ts
packages/geom/src/paths/spanFit.ts
packages/geom/src/paths/spiro.ts
packages/geom/src/paths/spiroPath.ts
packages/geom/src/paths/splitByClosure.ts
packages/geom/src/paths/splitSubpaths.ts
packages/geom/src/paths/transform.ts
packages/geom/src/paths/transformPath.ts
packages/geom/src/paths/tugPathEnd.ts
packages/geom/src/paths/tweenPaths.ts
packages/geom/src/paths/winding.ts
packages/geom/src/paths/zigzagPath.ts

<!-- done: 10 findings, files read: 12 -->
