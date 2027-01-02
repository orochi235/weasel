---
packages: [geom]
---

# 2.1 Geometry

`@weasel-js/geom` is the geometry kernel under every other weasel package: plain functions over numbers and
typed arrays, with no DOM and no React. It holds affine transforms, boxes, Bézier math, the `Path` shape type
and what operates on it, easing curves, and arc-length queries. Its one dependency is `@msb235/blits`, which
runs the named easings.

| Import path | Holds | Optional peer it needs |
|---|---|---|
| `@weasel-js/geom` | Everything on this page not listed under a subpath. | none |
| `@weasel-js/geom/curves` | Curve representations over one shared anchor list. | none |
| `@weasel-js/geom/booleans` | Booleans on path fills, and cutting a path along a line. | `polygon-clipping` |
| `@weasel-js/geom/tessellate` | A path's fill as triangles, and its contours as polylines. | `earcut` |
| `@weasel-js/geom/warp` | Plane and cloth warps, and any warp as data. | none |
| `@weasel-js/geom/warp/pins` | Pin warps, and the maps that take a warp of any kind. | `earcut` |
| `@weasel-js/geom/3d` | Vectors, quaternions, 4×4 matrices, and rays. | none |
| `@weasel-js/geom/nd` | Geometry over number arrays of any length: flats, the snap resolver, a BVH. | none |

Install a peer only if you import the entry that needs it. Importing anything from `./tessellate` loads
`earcut`, the polyline functions included. `./3d` and `./nd` repeat names from the root (`dot`, `scale`,
`invert`, `identity`, `distance`), so import from one entry or alias at the import.

Paint and a stroke as geometry are [§2.2](02-paint-and-stroke.md). A
canvas's view is [§4.7](../04-drawing/07-the-view.md). How a canvas feeds the snap resolver is
[§5.18](../05-input/18-snapping.md), and what plays an easing is
[§8.2](../08-motion/02-the-animator.md). The editing commands built on this page are
[§6.7](../06-editing/07-booleans.md), [§6.8](../06-editing/08-paths.md), and
[§6.9](../06-editing/09-path-effects-and-warps.md); the 3D kernel is
[§10.1](../10-other-spaces/01-3d.md). The guide teaches paths in [Chapter 24](../../24-paths.md).

## Conventions

- **Loose numbers in hot paths.** Scalar and single-segment functions take `x, y` as separate arguments and
  return tuples, so a loop allocates nothing. Functions over whole paths and anchors use `Point`, `{ x, y }`.
- **Doubles for math, float32 for storage.** A `PolygonPath` keeps its coordinates in a `Float32Array`, so
  tolerances are sized for float32: `EPS` is `1e-6`, and `approxEq(a, b, eps = EPS)` scales it by magnitude.
- **Radians, with y down.** Every angle is in radians (`DEG_TO_RAD` and `RAD_TO_DEG` convert). `rotate(rad)`
  turns clockwise in canvas coordinates, and a positive signed area is clockwise on a y-down screen.
- **`null` is "no answer".** A singular matrix, an empty input, a path with no points, and a cut that cuts
  nothing each answer `null`. The tables say which.
- **Flattening tolerance is in world units.** A curve is flattened to chords within the tolerance, which is
  `DEFAULT_FLATTEN_TOLERANCE` (0.5) unless a table says otherwise. Tighten it at a large scale.

## Value types

| Type | Shape | Notes |
|---|---|---|
| `Affine` | `readonly [a, b, c, d, e, f]` | Canvas and `DOMMatrix` order: `x' = a·x + c·y + e`, `y' = b·x + d·y + f`. |
| `Box` | `readonly [minX, minY, maxX, maxY]` | An axis-aligned box as a tuple. |
| `Rect` | `{ x, y, width, height }` | The same box as an object. |
| `View` | `{ x, y, scale: { x, y } }` | The world point at the canvas's top-left, and pixels per world unit per axis (§4.7). |
| `GlMat3` | `Float32Array | Float64Array`, nine elements | The same affine laid out column-major for `uniformMatrix3fv`. |
| `Path` | `RectPath | PolygonPath` | A shape. See [Paths](#paths). |

| Function | Answers |
|---|---|
| `identity()`, `translate(tx, ty)`, `scale(sx, sy)` | The identity, a translation, and a scale about the origin. |
| `rotate(rad)`, `rotateAboutPoint(cx, cy, rad)` | A rotation about the origin, and about a pivot. |
| `rectToRect(sx, sy, sw, sh, dx, dy, dw, dh)` | The map from a source rect onto a destination rect. A source axis with no extent keeps a scale of 1, so that axis only translates. |
| `multiply(m, n)` | The composition that applies `n` first, then `m`. |
| `invert(m)` | The inverse, or `null`. |
| `transformPoint(m, x, y)` | The mapped point, as `[x, y]`. |
| `transformCoords(m, coords)` | An interleaved `x, y` stream mapped into a fresh `Float64Array`. |
| `fitAffine(from, to)` | The affine carrying one point stream closest to another, by least squares: a similarity when the points lie on one line, `null` for fewer than two distinct points. |

`invert` answers `null` for a matrix that is singular, not finite, or too ill-conditioned: its condition number
reaches `1 / SINGULAR_RATIO` (`1e12`). The 3D `invert` uses the same test, so both refuse the same matrices.

The `mat3` namespace holds the `GlMat3` operations: `mat3.identity`, `mat3.fromAffine`, `mat3.toAffine`,
`mat3.multiply(m, n)` (`m · n`), `mat3.translated(m, tx, ty)` and `mat3.scaled(m, sx, sy)` (which compose onto
`m`), `mat3.invert`, `mat3.transformPoint`, `mat3.toUniform` (a float32 copy for upload), `mat3.screenToClip`,
`mat3.meanScaleOf`, and `mat3.minScaleOf`. Every matrix it builds is a `Float64Array`. `viewToMat3(view)`
builds the world-to-screen `GlMat3` for a `View`.

| Function | Answers |
|---|---|
| `boundsOfCoords(coords)` | The tight `Box` of an interleaved stream, or `null` when empty. |
| `unionBox`, `boxContainsPoint`, `boxContainsBox`, `boxesIntersect` | The `Box` operations, all edges inclusive. |
| `rectsIntersect(a, b)`, `rectsOverlap(a, b)` | Whether two rects meet, edges included; and whether they share interior, so rects that only touch answer false. |
| `rectsCross(a, b)` | As `rectsOverlap`, but a rect with no width or height counts where it runs strictly inside the other. |
| `rectContainsPoint`, `rectContainsPointHalfOpen` | Inclusive; and left and top edges in, right and bottom out, so tiled rects never both claim a point. |
| `rectBetween`, `growRect`, `rectsEqual`, `unionRects`, `rectToContour` | A rect from two corners, grown, compared, united (`null` for none), and as a clockwise ring of corners. |
| `viewWorldToScreen`, `viewScreenToWorld`, `viewRectToScreen` | Points and rects through a `View`. A flipped axis still gives a rect of positive size. |
| `normalizeZoom(zoom)` | The zoom, or `ZOOM_FLOOR` (`1e-9`) for anything not a finite number at least that large. |

## Paths

```ts
type Path = RectPath | PolygonPath;
interface RectPath { kind: 'rect'; x: number; y: number; width: number; height: number }
interface PolygonPath {
  kind: 'polygon';
  commands: Uint8Array;                    // one code per command
  coords: Float32Array;                    // each command's coordinates, in order
  fillRule: 'nonzero' | 'evenodd';
  openFill?: 'close' | 'none';
  corners?: readonly (CornerSpec | null)[];
  origin?: { readonly x: number; readonly y: number };
}
```

| Command | Code | Coords | Meaning |
|---|---|---|---|
| `M` | `PATH_M` (0) | 2 | Opens a new subpath. |
| `L` | `PATH_L` (1) | 2 | A straight segment from the pen. |
| `C` | `PATH_C` (2) | 6 | A cubic: two control points, then the endpoint. |
| `Q` | `PATH_Q` (3) | 4 | A quadratic: one control point, then the endpoint. |
| `Z` | `PATH_Z` (4) | 0 | Closes the subpath back to its start, and leaves the pen there. |

- **A built path is never written in place.** Hit tests, length tables, and meshes are cached by the path
  object, so a changed shape is a new path.
- **A rect is the fast path**: its bounds and hit tests are arithmetic. `asPolygonPath(path)` gives the same
  outline as a command stream, the four corners clockwise from `(x, y)`.
- **`origin` is where `coords` are measured from.** A pair `(x, y)` stands for `(origin.x + x, origin.y + y)`,
  added in doubles, so a shape far from 0 keeps its fractions. Anything reading `coords` directly must add
  it: `worldCoords(path)` gives the coordinates in the path's own space. Producers that pick an origin do so
  once a coordinate passes `ORIGIN_THRESHOLD` (16,384) from 0.
- **`openFill` says whether a fill closes an open subpath** with a straight edge back to its start (`'close'`)
  or leaves it unfilled (`'none'`). Absent, the path follows the engine default, which starts at `'close'`
  and is set by `setDefaultOpenFill`. `fillsOpenSubpaths(path)` is what painting, area, and the filled hit
  tests all ask.
- **`corners` are specs, not geometry.** Each non-null slot, by flat anchor index, cuts that anchor in a corner
  shape, and `resolveCorners(path)` expands them. Bounds, hit tests, length tables, tessellation, and
  `pathToD` read the expanded shape. `flatAnchorIndices(path)` answers, for each `M`, `L`, `C`, or `Q`, the flat
  anchor index it draws (a closing curve folded onto its subpath's first anchor reads that one's; one folded onto
  the pen of a subpath opened without an `M` reads -1).
- **A subpath can open without an `M`**: after a `Z`, at the closed subpath's start; before any `M`, at the
  path's origin.

`forEachSegment(commands, coords, visit, start)` walks the stream, calling `visit` with each command, its
coordinate offset, and the pen position before it. Returning `false` stops the walk. An undeclared code throws.

### Building

| `PathBuilder` method | Effect |
|---|---|
| `moveTo(x, y)`, `lineTo(x, y)` | An `M` or an `L`. |
| `curveTo(x1, y1, x2, y2, x, y)`, `quadTo(x1, y1, x, y)` | A cubic or a quadratic, control points first. |
| `close()` | A `Z`. A drawing command after it first writes an `M` at the closed subpath's start. |
| `setFillRule(rule)`, `setOpenFill(rule)` | The fill rule (default `'nonzero'`), and the path's own `openFill` (unset, the engine default). |
| `setOrigin(x, y)` | Measures the coordinates from `(x, y)`. Points are still given in the path's own space. `(0, 0)` asks for no origin. |
| `build()` | The `PolygonPath`, measured from an origin it picks if none was set and the coordinates pass `ORIGIN_THRESHOLD`. Every other method returns the builder. |
| `PathBuilder.fromPath(path)`, `PathBuilder.like(path)` | A builder seeded with a path's commands and settings; and an empty one with `path`'s fill rules. |

| Constructor | Builds |
|---|---|
| `rectPath(x, y, width, height)` | A `RectPath`. |
| `polygonFromPoints(points, { fillRule? })` | A closed polygon through `points`. |
| `polylineFromPoints(points)`, `linePath(a, b)` | An open polyline, with no closing edge. |
| `ellipsePath(bounds)` | The ellipse inscribed in a `Rect`, as four cubics. |
| `regularPolygonPath(center, radius, sides, rotation = 0)` | A regular polygon, first vertex on the +x axis. `sides` must be a whole number from 3 to 1,000,000, or it throws a `RangeError`. |
| `starPath(center, outerRadius, points = 5, innerRadius = outerRadius / 2, rotation = 0)` | A star. `points` must be a whole number from 2 to 1,000,000. |
| `circlePath(cx, cy, r, segments = 32)` | A circle as straight segments, for chrome and markers. |
| `roundRectPath(x, y, width, height, r, cornerSamples = 8)` | A rounded rect as straight segments. `r` is clamped to half the shorter side. |
| `squarePath(cx, cy, size)`, `rectMarkerPath(x, y, width, height)` | A square about a center, and a rect, each as a `PolygonPath`. |

**`pathFromD(d, onWarn?)`** parses SVG path data: `M L H V C S Q T A Z` in either case, with arcs converted to
cubics. Data in error is drawn as SVG renders it, up to the error and no further, with each problem sent to
`onWarn`; data that does not begin with a moveto builds an empty path. **`pathToD(path)`** writes the inverse:
absolute commands only, numbers rounded to six decimals, corners expanded.

**`schneiderFit(samples, errorTolerance)`** fits cubics to sampled points within `errorTolerance` world units:
an `M` at the first sample, then `C` segments. `fitCubicWithTangents(samples, tStart, tEnd, { params?,
passes = 4 })` fits one cubic with its control points held to two unit tangents, and answers `{ cp1, cp2 }`.

### Measuring

| Function | Answers |
|---|---|
| `boundsOfPath(path)` | The bounding box as a `RectPath`. Curves count by their extrema, never their control points. A path that draws nothing gives a zero-size rect at `(0, 0)`. |
| `boundsOfPaths(paths)` | The box around several paths, or `null` when none draws. |
| `pathSignedArea(path)` | The signed area over all contours, curves integrated exactly. A hole wound against its outer contour subtracts. |
| `pointAlongPath(path, t, opts?)` | The `PathStation` (`point` and unit `tangent`) at fraction `t` of the length, `t` clamped to 0..1; `null` for a path with no points. |
| `measurePath(path, opts?)` | A `PathMeasure` for many stations along one path, or `null` likewise. |
| `pathLengthTable(path)` | The path's exact `LengthTable`, kept per path. |
| `pointAtLength(table, s)` | The point and unit tangent at length `s`, as three-component tuples. The point is measured from `table.origin`: add it to get the path's own space. |
| `lengthAtAnchor(table, anchor)`, `anchorAtLength(table, s)` | Length at an anchor position and back. `3.5` is halfway along the segment after anchor 3, by length. |
| `curveSpan(table, span)`, `lengthAtCurve(table, at)` | Lengths as `CurvePosition`s (`{ run, segment, t }`) and back. A curve position names the same place on every flattening. |

Length is in pen order: subpaths in order as one run, the lift between them covering no distance. Lengths and
points are exact whatever the options are. `flattenTolerance` (default 0.5) sets only the headings `at` answers
and the search `nearest` runs; `keepCorners` (default false) keeps a sharp vertex as a corner, so a smooth
heading does not blend across it. A path of zero length answers at its single point, heading along +x.

A `PathMeasure` has `length`, `closed`, `vertices` (arc length at each flattened vertex), `breaks` (pen lifts
and kept corners), `at(s, smooth?)` (the station at distance `s`, clamped), and `nearest(p)` (the station
nearest a point, with its `s` and `distance`).

### Transforming

| Function | Answers |
|---|---|
| `translatePath(path, dx, dy)` | The path moved. |
| `transformPath(path, m, opts?)` | The path through an `Affine`. A rect stays a rect under an axis-aligned map (a mirror is normalized to positive extent) and becomes a four-corner polygon under rotation or shear. |
| `fitPathToRect(path, target)` | The path scaled and moved so its bounds land on `target`. An axis with no extent translates. |
| `reversePath(path)` | Every contour traversed backwards: the same region with the opposite winding. |
| `drawsBeforeMove(commands)` | Whether a drawing command comes before the first `M`: a path that starts at its origin, (0, 0) without one. |

Each returns a new path. `transformPath` takes `autoOrigin` (default `true`: a result past `ORIGIN_THRESHOLD`
gets an origin) and `expandCorners` (default `false`: each corner radius scales by the map's mean scale and
stays editable; `true` draws corners as the curves a non-uniform map makes of them and drops their specs).

### Hit-testing

A polygon path is tested as its filled region: curves are flattened, `fillRule` is honored, and an open
subpath counts as closed only where a fill closes it. Every test counts boundaries in, so a rect path and the
same square as a polygon answer the same.

| Function | Answers |
|---|---|
| `pathContainsPoint(path, x, y, opts?)` | Whether the point is in the filled region, outline included. |
| `strokeHitTest(path, x, y, threshold, opts?)` | Whether the point is within `threshold` world units of the outline, open or closed. |
| `pathContainsRect(path, rect, opts?)`, `pathIntersectsRect(path, rect, opts?)` | Whether the rect lies wholly in the fill, or shares any point with the path. |
| `pathContainsPolygon(path, polygon, opts?)`, `pathIntersectsPolygon(path, polygon, opts?)` | The same for a polygon of points. |
| `polygonContainsPath(polygon, path, opts?)`, `polygonIntersectsPath(polygon, path, opts?)` | The other direction, for a lasso. A polygon of fewer than three points answers false. |
| `pathDistanceToPoint(path, px, py)` | The distance to the path's boundary, with no fill logic: positive inside as well as outside. |
| `nearestOnPath(commands, coords, px, py, start)` | The nearest point on a command stream as `{ x, y, t, distance, commandIndex, coordIndex }`, or `null` when it has no segment. Pass the initial pen as `start` in the coordinate frame of the arrays. Corners must already be expanded. |
| `nearestOnSegment`, `nearestOnQuadratic`, `nearestOnCubic` | The nearest point on one segment, as `{ x, y, t, distance }`. |

| Option | On | Default | Meaning |
|---|---|---|---|
| `flattenTolerance` | every function that takes `opts` | 0.5 | Flattening tolerance, in world units. |
| `filled` | `polygonContainsPath`, `polygonIntersectsPath` | `true` | False when nothing paints the interior: only the drawn line counts. |
| `slop` | `strokeHitTest` | none | `{ px, transform }`: extra reach in screen pixels, after `transform` carries the path's frame to the screen. |
| `span` | `strokeHitTest` | none | Only the outline between two curve positions counts: the visible part of a trimmed stroke. |

### Editing form

The form a pen tool edits is a list of anchors per subpath. A `PenAnchor` is `{ x, y, inHandle?, outHandle?,
corner? }`: handles are points in the same space as the anchor, absent when the adjoining segment is straight.

| Function | Answers |
|---|---|
| `pathToAnchors(path)` | `{ anchors: PenAnchor[][]; closed: boolean[] }`, one list per subpath. A quadratic decodes to the cubic that traces the same curve. |
| `anchorsToPath(anchors, closed, like?)` | The path back. A segment with neither handle is an `L`; with either, a `C`, a missing handle placed on its anchor. A closed subpath's last anchor sitting on its first is kept as its own: the straight closing edge after it is written as a `C` with its controls on its ends, which `pathToAnchors` reads as straight where it has no length; any other closing `C` keeps its handles. Given `like`, the result keeps its fill rules and origin. |
| `countPathAnchors(path)`, `isAnchorSmooth(a)` | How many anchors a path has (a rect has four), and whether an anchor's handles are collinear through it on opposite sides. |
| `splitSubpaths(path)` | One path per subpath. `fillRule` carries over unchanged, so an even-odd hole becomes its own filled region. |
| `splitByClosure(path)`, `hasOpenSubpath(path)` | `{ closed, open }`: the subpaths a `Z` closes and those left open, each `null` when empty; and whether any is open. |
| `joinPaths(parts)` | The parts as one `'nonzero'` compound path. |

A *flat anchor index* counts anchors in walk order across subpaths. Corner specs and constraints use it.

### Constraints

A `PathConstraint` holds anchors in a relation. It names anchors by flat index and is plain JSON, so a list
can be kept in scene data. An `AnchorPair` is two indices: the line from the first anchor to the second.

| `kind` | Names | Holds |
|---|---|---|
| `fixed` | `anchor` | The anchor where it was before the edit. |
| `tangent` | `anchor` | The anchor's two handles on one line through it, pointing apart, lengths free. Needs both handles. |
| `horizontal`, `vertical` | `segment` | The pair along an axis of the frame the solve is given. |
| `parallel`, `perpendicular`, `equalLength` | `segments` (two pairs) | The relation between the two pairs. |
| `length` | `segment`, `length` | The pair's distance, in the path's own units. |
| `coincident` | `anchors` | Two anchors at one point. |
| `onPath` | `anchor`, `segment` | The anchor on the path's segment between the pair, anywhere along it. |

| Function | Answers |
|---|---|
| `solveConstraints(points, constraints, opts?)` | The points moved the least that makes the constraints hold: `{ points, converged, iterations, unsatisfied }`. |
| `solvePathConstraints(path, constraints, opts?)` | The same over a path's anchors, plus `path`: the same object when nothing moved. |
| `constrainPathEdit(before, after, constraints, opts?)` | An edit finished so the constraints hold again: `{ path, constraints, converged, unsatisfied }`. |
| `constrainPathsEdit(items, links?)` | Several paths solved together, tied by `PathLink`s: constraints naming anchors of more than one path. |
| `unsatisfiedConstraints(points, constraints, opts?)` | Indices of the constraints that do not hold, within `CONSTRAINT_TOLERANCE` (`1e-3`) by default. |
| `unsatisfiedPathConstraints(paths, constraints, opts?)` | The same for stored paths, the anchors numbered over them one after another: each path's float32 rounding is allowed for, and an `onPath` whose two anchors no segment joins fails. |
| `constraintFitsPaths(paths, constraint)` | Whether the paths have every anchor the constraint names, and the segment an `onPath` does. |
| `conflictingConstraints(points, constraints, opts?)` | For each group of constraints sharing anchors that cannot all hold, a minimal subset that still cannot (drop any member and the rest can hold; a conflict of fewer members may exist elsewhere in the group), plus every constraint that cannot apply at all. |
| `anchorsBefore(before, after, origins)`, `remapConstraints(constraints, before, after, origins)` | Constraints carried through an edit that renumbers, copies, or reverses anchors. Each segment stays on the curve it named. One naming a removed anchor is dropped, and so is an `onPath` whose segment was split. An `onPath` whose segment was already missing is kept if its anchors survive. |

- **`constrainPathEdit` holds what the edit moved.** Moved anchors and handles stay put where they can, `fixed`
  anchors go back, and the rest move the least they must. Its `origins` option is what
  `editAnchorSetTracked` answered for the edit; without it, an edit that changes the anchor count drops every
  constraint.
- **A constraint that already failed is not solved.** One that did not hold before the edit is left out of the
  solve and reported in `unsatisfied`. When the rest cannot all hold, `converged` is false.

| `solveConstraints` option | Default | Meaning |
|---|---|---|
| `held`, `heldHandles` | none | Anchors and handles the edit placed. They move only when nothing else can satisfy the constraints. |
| `still`, `locked` | none | Anchors held more firmly than `held` ones; and anchors and handles that never move. |
| `reference` | where each anchor is now | Where a `fixed` constraint keeps each anchor. |
| `axisAngle` | 0 | Radians the frame `horizontal` and `vertical` read is turned from the world's axes. |
| `maxIterations`, `tolerance` | 100, `1e-7` | The iteration cap, and the largest residual the solve stops at. |

## Curves

| One segment, as loose numbers | Answers |
|---|---|
| `cubicEvalAt(x0, y0, …, x3, y3, t)`, `quadraticEvalAt(…, t)` | The point at parameter `t`, as `[x, y]`. |
| `splitCubicAt(…, t)`, `splitQuadraticAt(…, t)`, `splitLineAt(…, t)` | The two halves, which together trace the original exactly. |
| `elevateQuadraticToCubic(…)` | The two cubic control points of the same curve. |
| `cubicBounds(…)`, `cubicAxisExtremaTs(p0, p1, p2, p3)` | The tight `Box` of a cubic, and the parameters where one coordinate is stationary, including pauses without a change in direction. See `segmentExtremaTs` for turns only. |
| `flattenCubic(…, tolerance, out)`, `flattenQuadratic(…, tolerance, out)` | Appends chord endpoints to `out`. The start point is not appended. |
| `segmentLength(coords, dim, a = 0, b = 1)` | The arc length of one Bézier segment between two parameters. |

### Curve representations (`geom/curves`)

A `CurveRepresentation` reads one list of `SharedAnchor`s and draws it its own way: `evaluate(anchors, t)` with
`t` in 0..1 over the whole curve, `toPath(anchors)`, `curvatureAt(anchors, t)` (positive curls left), and
`discriminators(anchors)` (the controls it offers). `CURVE_REPS` keys them by kind. An edit to an anchor's
position reaches every representation; an edit to a field only one reads affects only that one.

| Kind | How it reads the anchors |
|---|---|
| `bezierCubic` | Two control handles per segment (`inHandle`, `outHandle`). An absent handle is derived from the neighbors. |
| `bezierQuadratic` | One control point per segment. |
| `nurbs` | Anchors as weighted control points (`weight`, default 1) that the curve is pulled toward and does not pass through. Its path is flattened to line segments. |
| `spiro` | On-curve points with a `spiroType` (default `'smooth'`), solved as a spiro curve and written as cubics. |

### Interpolating splines

These are in the root entry. `sampleByInterpolation(anchors, samplesPerSegment, mode)` samples a curve through
every anchor and answers `(n - 1) * samplesPerSegment + 1` points, or `[]` for fewer than two anchors.
`sampleCatmullRom(anchors, samplesPerSegment, alpha = 0.5)` and `sampleMonotone` are the samplers it picks from.

| `InterpolationMode` | Curve |
|---|---|
| `'linear'` | Straight between anchors. |
| `'catmull-rom'` | Centripetal Catmull-Rom (α = 0.5): no cusps and no self-intersection. |
| `'catmull-rom-uniform'`, `'catmull-rom-chordal'` | α = 0, which can cusp at sharp angles; and α = 1. |
| `'monotone'` | Monotone cubic: never overshoots its neighboring anchors on either axis. |

### Spiro curves

A spiro curve is a spline defined by on-curve points alone. An Euler-spiral segment runs between each pair of
neighbors, and the segments are solved together, so moving a point re-solves the whole curve. The solver is in
the root entry; the `spiro` representation wraps it.

| `SpiroKind` | At the point |
|---|---|
| `smooth` | Tangent and curvature continue. |
| `g4` | Tangent, curvature, and the curvature's first two derivatives continue. |
| `corner` | The two sides are independent, and each meets the point with zero curvature. |
| `left`, `right` | The segment arriving (`left`) or leaving (`right`) is straight, and the curve on the other side continues the line. |

Two straight segments meet at the angle set by their endpoints, regardless of the shared point’s kind.

| Function | Answers |
|---|---|
| `solveSpiro(points, closed)` | The solved `SpiroSegment`s: each a straight line or a placed Euler spiral. |
| `spiroToPath(contours, { tolerance = 1e-4, like? })` | `{ path, at }`: the curve as cubics, and the flat anchor index each point became. `tolerance` is a fraction of each segment's arc length. |
| `spiroContoursOf(path, kinds, at)` | The points read back out of such a path, or `null` when `kinds` and `at` do not describe it. |
| `spiroControlPath(contours)`, `spiroContoursFromControl(control, before, fallback = 'smooth')` | The straight-sided path through the points, for an editor to show and move; and an edited one read back. |

## Easings

An `EasingFn` maps progress `t` in 0..1 to eased progress. It passes through 0 at 0 and 1 at 1, and may leave
that range in between (back, elastic).

| Export | What it is |
|---|---|
| `linear`, `easeInQuad`, `easeOutQuad`, `easeInOutQuad`, … | The named curves: `In`, `Out`, and `InOut` of `Quad`, `Cubic`, `Quart`, `Quint`, `Sine`, `Expo`, `Circ`, `Back`, `Elastic`, and `Bounce`. |
| `EASINGS`, `EasingName`, `EASING_NAMES` | The same functions keyed by name, the name type, and the names as a list. |
| `EasingSpec` | An easing as a value: an `EasingFn`, an `EasingName`, or a `BezierEasing`, `{ bezier: [x1, y1, x2, y2] }` in CSS `cubic-bezier()` order. |
| `resolveEasing(spec?)` | The function for a spec. `undefined` is linear; an unknown name throws. |
| `easingBezier(spec?)`, `easingDataOf(name)` | A spec's control points, or `null`; and the data a named curve is stored as (control points, or `{ linear }` points). |
| `easingLabel(spec?)`, `sampleEasing(spec, count)` | What an editor shows (`'custom'` for a function that is not a built-in), and evenly spaced samples for drawing. |
| `SPRING_PRESETS` | Spring tunings as data, an alternative to an easing curve and not a modifier on one. |

- **blits runs them.** Each named function is the curve blits' `curve()` runs under that name, and a
  `BezierEasing` resolves through blits' cubic-bezier. Two equal bezier specs resolve to one function.
- **A bezier's `x1` and `x2` are clamped to 0..1**, as CSS requires. `y1` and `y2` are free, for overshoot.
- **Store names and control points, not functions.** A wrapped or hand-written function cannot be named.

| `SpringPresetName` | `stiffness` | `damping` | `mass` |
|---|---:|---:|---:|
| `gentle` | 120 | 14 | 1 |
| `wobbly` | 180 | 12 | 1 |
| `stiff` | 210 | 20 | 1 |
| `slow` |  80 | 20 | 1 |

## Booleans (`geom/booleans`)

These work on what a fill covers. A `BooleanPiece` is `{ path, sources }`, where `sources` are the indices of
the inputs the piece came from.

| Function | Answers |
|---|---|
| `pathUnion(...paths)`, `pathIntersect(...paths)` | What any input covers, and what all cover. |
| `pathSubtract(a, b)`, `pathExclude(...paths)` | `a` less `b`, and what an odd number of inputs cover. |
| `pathDivide(...paths)`, `pathDividePieces(...paths)` | One piece per set of inputs covering some region. For two inputs: `A − B`, `B − A`, and `A ∩ B`. |
| `pathFacePieces(...paths)`, `pathFaceArrangement(paths, opts?)` | The same with each region split into its connected parts; and those faces with which pairs share an edge. |
| `pathTrim(...paths)` | Each input less what the inputs after it cover: the part left showing. |
| `pathMerge(paths, keyOf)` | `pathTrim`, then the pieces whose inputs share a key (their paint, say) united. Keys compare with `===`. |
| `pathCrop(...paths)`, `pathCropPieces(...paths)` | Each input clipped to the last one, which is the mask and is discarded. |
| `splitPathBySegment(path, a, b, opts?)`, `splitPathByPolyline(path, cut, opts?)` | The fill cut along a line into closed pieces, or `null` when no chord is cut. |
| `snipPathByPolyline(path, cut)` | The stroke cut wherever an open polyline crosses it, or `null` when nothing is cut. |
| `snipPathsAtCrossings(paths)` | Each path's stroke cut where another crosses it: per path, its pieces or `null`. |
| `pathToMultiPolygon(path, opts?)`, `multiPolygonToPath(mp)` | Conversion to and from the clipper's `MultiPolygon`. |
| `trianglesToPath(vertices, indices)`, `ringsToPath(rings)` | The union of a triangle mesh, or of rings under the nonzero rule, as a path. |

- **Curves are kept.** Each curve in a result is a piece of an input curve. Inputs of straight lines only,
  very large inputs, and some tangencies are flattened and clipped by `polygon-clipping` instead, and that
  result has only `M`, `L`, and `Z`.
- **The result's `fillRule` is always `'nonzero'`.** `pathTrim`, `pathMerge`, and `pathCrop` read their inputs
  back to front: the last is topmost.
- **An open contour counts as a fill counts it** (see `openFill`). The snip functions are the exception: they
  cut the stroke and close nothing.
- **Split pieces keep their segment types.** Curves are split by de Casteljau subdivision, and the new edges
  follow the cut as straight lines.

## Tessellation (`geom/tessellate`)

| Function | Answers |
|---|---|
| `tessellate(path, { flattenTolerance? })` | The fill as a triangle `Mesh`: curves flattened, then triangulated by `earcut`. |
| `extractPolylines(path, { flattenTolerance?, offset? })` | Each contour as a `Polyline`: interleaved `points`, `closed`, per-point anchor parameters, and the `origin` the points are measured from, when the path has one. `offset` is how far out a stroke's edge sits, so that edge stays within tolerance too. |
| `trimPolyline(pl, startInset, endInset)` | An open polyline shortened from either end. `pl` itself when there is nothing to do or it is closed; `null` when the insets consume the whole run. |
| `cutPolyline(pl, from, to)` | The part of an open polyline between two distances along it, at double precision. `pl` itself when neither end is cut; `null` when nothing lies between. |
| `polylineAtCurve(pl, segment, t, run?)` | Where a curve position falls on one flattening: `{ length, x, y }`. |

| `Mesh` field | What it is |
|---|---|
| `vertices`, `indices` | Interleaved `x, y` in a `Float32Array`, in path-local coordinates, and triangle indices in a `Uint32Array`. |
| `anchorA`, `anchorB`, `anchorT` | Per vertex, the two anchors it lies between and the arc-length fraction from A to B. A vertex on an anchor has `A === B` and `t = 0`. A path that opens with a drawing command rather than an `M` starts at an anchor no command wrote, `IMPLICIT_ANCHOR`; read a per-anchor array (colors, widths) at `anchorSlot(id)`, which answers anchor 0 for it. |
| `requiresStencil` | Set for an `'evenodd'` path whose crossings would cost more than `MAX_EVENODD_RESOLVE_WORK` to resolve. Its triangles are a per-contour fan, and a renderer must draw it with a stencil two-pass. |
| `origin` | The point `vertices` are measured from, carried from the path's `origin`. |

## Warps (`geom/warp`, `geom/warp/pins`)

A warp exists in two forms: a map of the plane, and `PathWarp` data a shape holds so the warp can be edited
again later. A pin warp triangulates the shape's fill, so its map and whatever takes a warp of any kind are in
`geom/warp/pins`, which needs `earcut`; everything else here is in `geom/warp`, which needs no peer.

| Kind | Maps | As data |
|---|---|---|
| Plane | `bilinearQuad(q)`, `projectiveQuad(q)`: the unit square onto a `Quad`. | `PlaneWarp`: `box`, `corners`, and `mode` (`'free'` is bilinear, `'perspective'` projective). `planeOver(box, mode = 'free')` starts one. |
| Cloth | `bicubicMesh(grid)`, `coonsMesh(grid)`: the unit square through a `MeshGrid`. | `ClothWarp`: `box`, `mesh`, and `mapping` (`'bicubic'` or `'coons'`). `clothOver(box, rows, cols, mapping = 'bicubic')` starts one. |
| Pin | `pinWarpMap(source, pins)`, from `geom/warp/pins`: pins dragged on a shape, everything between moved as rigidly as the pins allow. | `PinWarp`: `pins`, each a `WarpPin`, `{ from, to }`. |

| Function | Answers |
|---|---|
| `warpPath(path, map, { tolerance = 0.5, expandCorners = false })` | The path carried through any point map and refitted as cubics. Every anchor stays an anchor, and a segment the map keeps straight stays straight. `expandCorners` warps corner specs as the curves they draw rather than keeping them on their anchors. |
| `boxWarpMap(warp, source)` | The point map a plane or cloth warp makes. |
| `applyPathWarp(source, warp, tolerance = 0.5)`, `pathWarpMap(warp, source)` | From `geom/warp/pins`: `source`'s drawn outline warped by `PathWarp` data of any kind, and the point map that data makes. |
| `warpControls(warp)`, `moveWarpControl(warp, index, to)` | The points a user drags, and the warp with one moved. |
| `resizeCloth(warp, rows, cols)`, `meshGridOver(box, rows, cols)` | A cloth warp at a new resolution, and an even grid over a box. |
| `pinWarpMesh(path, pins, { vertices = 400 })`, `createArapSolver(mesh, pinned)` | From `geom/warp/pins`: the triangle mesh a pin warp deforms, and the as-rigid-as-possible solve behind it. |
| `unwarpPoint(map, target, guess = target, tolerance = 1e-3)` | The point a map sends to `target`. |

- **A `Quad` is ordered** top-left, top-right, bottom-right, bottom-left.
- **A projective map needs a strictly convex quad.** `projectiveQuad` answers `null` otherwise, and a
  perspective `PlaneWarp` falls back to the bilinear map until its corners are convex again.
- **A pin warp is the identity with no pins, or none moved**, and one pin moves the whole shape with it. A hard
  pull that turns triangles over is righted by an injective pass, so the outline does not fold back.

## 3D math (`geom/3d`)

| Family | Members |
|---|---|
| Vectors | `vec3`, `add`, `sub`, `scale`, `dot`, `cross`, `len`, `len2`, `normalize`, `distance`, `distance2`, `lerpPoint` |
| Quaternions | `quatIdentity`, `quatFromAxisAngle`, `quatMultiply`, `quatConjugate`, `quatRotate`, `quatFromBasis`, `quatSlerp` |
| Matrices | `identity`, `multiply`, `transformPoint`, `transformPoint4`, `invert`, `compose`, `perspective`, `lookAt` |
| Rays and boxes | `intersectRayAabb`, `intersectRayPlane`, `pointOnRay`, `nearestPointOnLine`, `nearestPointOnSegment`, `nearestPointsRayLine`, `transformAabb`, `aabbAround`, `aabbOfPoints` |
| Curves and lengths | `portControls`, `portCurvePoints`, `cubicPointAt`, `lengthTable3`, `pointAtLength` |

- **`Vec3` is `{ x, y, z }`, and `Quat` is `[x, y, z, w]`**, w last. `normalize` answers the zero vector, never
  `NaN`, for a vector with no length. `quatMultiply(a, b)` is the rotation `a` after `b`.
- **`Mat4` is 16 numbers, column-major**: element (row `r`, column `c`) is `m[c * 4 + r]`. `multiply(a, b)`
  applies `b` first, and `invert` answers `null` by the same test as the 2D one.
- **`compose(position, rotation, scaling)`** scales, then rotates, then moves. **`perspective(fovY, aspect,
  near, far)`** takes `fovY` in radians, looks down −z, and maps `near`..`far` to clip z −1..1.
- **`transformPoint` divides by w**, so a point on the eye plane comes back non-finite.
- **A `Ray`'s `direction` need not be unit length**: the `t` an intersection returns is in multiples of it.
  Both intersections answer `null` for a miss, and `intersectRayAabb` answers 0 for a ray starting inside.
- **`transformAabb` re-bounds all eight corners**, so a rotation widens the box.

## Any dimension (`geom/nd`)

Everything here takes plain number arrays (`Vec` is `readonly number[]`), so a tuple `[x, y, z]` passes as is.

| Family | Members |
|---|---|
| Points | `dot`, `distance`, `distance2`, `lerpPoint`, `segmentT`, `nearestPointOnSegment`, `pointSegmentDistance`, `pointSegmentDistance2` |
| Port curves | `portControls(a, b, outNormal, inNormal, reach = PORT_REACH)`, `portCurvePoints`, `cubicPointAt` |
| Flats | `nearestOnFlat`, `nearestInSpan`, `nearestBetweenFlats`, `intersectFlats`, `flatDim`, `solveLeastSquares`, `stepLine` |
| Snapping and indexing | `resolveSnap`, `createBvh`, `createSettledCache` |

**Port curves.** `portControls` answers the two cubic control points that make a curve leave one port along
its normal and arrive against the next port's normal. `PORT_REACH` (0.4) is how far a control point reaches,
as a fraction of the distance between the ends, and a `null` normal falls back to a point along the chord.

**Flats.** A `Flat` is an affine subspace, `{ at, dirs }`: a point, a line, or a plane, as `at + span(dirs)`.
`dirs` need not be orthonormal or independent. `intersectFlats(a, b, eps = 1e-6)` answers `null` when the two
miss each other by more than `eps`.

**The snap resolver.** `resolveSnap(problem)` answers the move, within the input subspace, nearest the raw move
on screen that meets the best-ranked set of candidates in reach. When nothing snaps, it answers the point of
the input subspace nearest the raw move. The result is `{ delta, members, satisfied, codim }`.

| `SnapProblem` field | What it is |
|---|---|
| `probes` | Points on the subject that should land on a locus: `{ id, at, role }`. |
| `input`, `delta0` | The `Flat` of move-space the result stays inside, and the unsnapped move. |
| `candidates` | `SnapCandidate`s, each one probe paired with one `locus` (a `Flat`), with a `tier`, a `reachPx`, an `order` (lower wins a tie), and optionally a `span`, `required`, and a `mark`. A `'fallback'` candidate holds only the axes no `'target'` claims. |
| `toScreen(world)` | World to screen pixels. |
| `poolSize`, `tolerance` | Candidates kept per probe (default 24), and the world-space tolerance for "on the locus" (default `1e-6`). |

**The BVH.** `createBvh(dim, entries?)` makes a bounding volume hierarchy over axis-aligned boxes, keyed by any
value. A `BoxN` is every minimum, then every maximum. It is a broad phase: boxes are closed, so two that touch
meet, and callers apply their own exact test. Changing the tree from inside a visit is undefined.

| `Bvh` member | Effect |
|---|---|
| `insert(key, box)`, `update(key, box)`, `remove(key)` | Each answers whether it took. A box with a non-finite coordinate or `min > max` is refused. |
| `refit()`, `rebuild()` | Tighten the node boxes after in-place moves; rebuild the hierarchy top-down. |
| `queryBox(box, visit)`, `queryPoint(p, visit)` | Visits each key the query reaches. `visit` returns false to stop. |
| `raycast(origin, dir, visit, tMax?)` | Visits in nondecreasing order of box entry distance. |
| `queryHalfSpaces(planes, visit)` | Visits keys whose box is not wholly outside any `HalfSpace` (`dot(normal, x) + offset >= 0` is inside). |

`createSettledCache({ reads = 2 })` decides when an index is worth building: `read(key, build)` answers `null`
until the same key has been read `reads` times in a row, then builds once and keeps the value.

## Read from

`packages/geom/package.json` and `README.md`. In `packages/geom/src/`: `index.ts`, `affine.ts`, `affineFit.ts`,
`box.ts`, `view.ts`, `glMat3.ts`, `viewToMat3.ts`, `scalar.ts`, `angle.ts`, `points.ts`, `path.ts`,
`commands.ts`, `openFill.ts`, `curve.ts`, `flatten.ts`, `nearest.ts`, `pathHitTest.ts`, `easings.ts`,
`easingSpec.ts`, and `portCurve.ts`; in `paths/`, `builder.ts`, `markers.ts`, `pathFromD.ts`, `pathToD.ts`,
`pathOrigin.ts`, `schneiderFit.ts`, `bounds.ts`, `boundsOfPaths.ts`, `winding.ts`, `pathAt.ts`,
`pathMeasure.ts`, `segmentLength.ts`, `transform.ts`, `transformPath.ts`, `pathDistance.ts`, `anchors.ts`,
`splitSubpaths.ts`, `splitByClosure.ts`, `corners.ts`, `spiro.ts`, and `spiroPath.ts`; `along/`;
`constraints/`; `curves/`; `spline/`; in `booleans/`, `index.ts`, `ops.ts`, `splitBySegment.ts`,
`snipAtCrossings.ts`, `adapter.ts`, `trianglesToPath.ts`, and `ringsToPath.ts`; in `tessellate/`, `index.ts`,
`tessellate.ts`, `mesh.ts`, `polyline.ts`, `trim.ts`, `atCurve.ts`, and `crossings.ts`; in `warp/`, `index.ts`,
`quad.ts`, `mesh.ts`, `pathWarp.ts`, `warpPath.ts`, `pinWarp.ts`, `pinWarpMesh.ts`, and `arap.ts`; `3d/`;
`nd/index.ts`, `snap/flat.ts`, `snap/resolve.ts`, `bvh/bvh.ts`, `bvh/bvhQuery.ts`, and `bvh/settledCache.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: the scalar, point, and ring helpers (`clamp`,
`lerp`, `niceStep`, `segmentT`, `polygonContainsPoint`); corner shapes (`CornerSpec`, `withCorner`,
`cornerTraces`); the anchor edits, selections, and symmetry (`editAnchorSet`, `anchorsInRect`,
`anchorSymmetry`); handle and segment edits (`bendSegment`, `convertSegments`, `fairAnchors`); joining and
extending ends (`joinAnchorsAt`, `tugPathEnd`, `reachToMeet`); simplifying and resampling (`simplifyPath`,
`resamplePath`, `growRegion`, `mergeRegion`); path effects (`roughenPath`, `zigzagPath`, `puckerBloatPath`,
`kneadPath`, `bendAlongPath`, `repeatAlongPath`); `tweenPaths`; crossings (`pathCrossings`, `snipPathAt`);
path snapping (`createPathSnapIndex`); track shapes and runs (`lineShape`, `arcShape`, `trackRun`,
`placeAlongRun`); curvature combs and Euler spirals (`curvatureComb`, `fitEulerSegment`); screen-pixel
extents (`pxExtent`, `standoff`, `meanScale`); pose frames (`poseFrameOf`, `pathInWorld`); `placeRect`; the
output grid (`alignToGrid`, `snapToPitch`); typed arrays in JSON (`reviveTypedArrays`); the remaining
`LengthTable` queries; the solve options for per-constraint frames, projections, and float32 rounding;
`PathLink` and `PathsEditItem` in full; `stepLine`; and the ARAP solver's stages and `trace`.
