# @weasel-js/geom

## 2.1.0

### Major Changes

- 97009f1: `cubicBezierEasing` is gone from geom and core: control points resolve through `resolveEasing`, which runs blits' cubic-bezier.
  
  `resolveEasing` caches one curve per set of control points. Code that builds a curve per pointer move, where that cache would fill, calls blits' `curve` directly; it throws on an `x1` or `x2` outside 0..1, which `resolveEasing` clamps.
  
  ```ts
  // before
  const ease = cubicBezierEasing(0.4, 0, 0.2, 1);
  // after
  const ease = resolveEasing({ bezier: [0.4, 0, 0.2, 1] });
  // or, uncached
  import { curve } from '@msb235/blits';
  const live = curve({ bezier: [0.4, 0, 0.2, 1] });
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- ba42c92: A path constraint solved far from the origin stays enforced and is no longer drawn as broken.
  
  `unsatisfiedConstraints` takes `float32: true` to allow each residual the rounding that storing its points as float32, as a path does, can put into it.
  
  <!-- entry: fix api -->
- 796cb56: `bendSegmentSymmetric` bends a segment and its images under a set of symmetries.
  
  It bends as `bendSegment` does and writes each handle it moved into that handle's images under the given `AnchorSymmetry`s, beside `translateAnchorsSymmetric` and `moveHandleSymmetric`.
  
  <!-- entry: api -->
- 4ea0095: A constraint between pinned anchors far from the origin no longer reads as broken after `constrainPathsEdit`. The solve's result now gets the float32 allowance the check before it had.
  
  `solveConstraints` takes a `float32` option to judge its result that way.
  
  <!-- entry: fix api -->
- 9a50754: `constrainPathsEdit` keeps a path the edit left alone nearly in place when a link pulls a dragged path to it.
  
  `solveConstraints` takes a `still` option: anchors held more firmly than `held` ones, giving way only when no other anchor can.
  
  <!-- entry: fix api -->
- 0df3c3e: `constrainPathsEdit` leaves a constraint broken before the edit out of the solve on a path stored far from 0. Its float32 allowance now comes from the offsets the path stores from its `origin`.
  
  `unsatisfiedConstraints` and `solveConstraints` take a `storedFrom` option, each anchor's path origin, to judge that way.
  
  <!-- entry: fix api -->
- 4190321: `cornerFrameAt` finds the corner a subpath's start takes from the end of a line closing back onto it, and each `CornerFrame` carries that end's index as `alias` and the spec it is drawn by as `spec`.
  
  <!-- entry: fix api -->
- 9151c78: `fitPathToRect` draws a polygon's round and beveled corners as the curves a nonuniform stretch makes of them, so a resized shape keeps its silhouette and its bounds land on the target box.
  
  `transformPath` takes the same as an option, `expandCorners`; without it, corners stay editable specs whose radii scale by the map's mean scale, as before.
  
  <!-- entry: fix api visual -->
- 97009f1: `easingDataOf(name)` returns a named easing as data: its cubic-bezier control points, or its `linear()` points.
  
  A curve is stored as `linear()` points where no single cubic fits it within 0.003.
  
  ```ts
  easingDataOf('easeOutBack');   // { bezier: [0.33333, 1.56725, 0.66673, 0.99994] }
  easingDataOf('easeOutBounce'); // { linear: [[0, 0], …, [1, 1]] }
  ```
  
  <!-- entry: api new -->
- 2e79549: `kneadPath` takes `radiusY`, the brush's reach along y, for a brush that is round on a view scaling y apart from x.
  
  `radius` is then its reach along x. Default `radius`, a round brush as before.
  
  <!-- entry: api -->
- 8ccfc20: An enclosing lasso takes an unfilled open path whose drawn line it encloses, even where the edge a fill would close it with runs outside.
  
  `polygonContainsPath` takes `filled`, as `polygonIntersectsPath` does: with `filled: false` an open subpath is only its drawn line. It defaults to true.
  
  <!-- entry: fix api -->
- 4ddd970: `nearestInSpan` in `@weasel-js/geom/nd` finds a flat's nearest point within a snap candidate's `span`, such as on a segment.
  
  <!-- entry: api -->
- 6f83f7b: `PathMeasure` lists the arc length at each vertex of the measured path (`vertices`) and where the path jumps (`breaks`): each pen lift between subpaths and, with `keepCorners`, each corner kept, with the station on either side.
  
  <!-- entry: new api -->
- 5f4e454: `rectsEqual(a, b)` answers whether two rects match coordinate for coordinate.
  
  <!-- entry: api -->
- 788050d: A constraint on a segment stays on it when an edit copies one of its anchors, as opening a closed subpath does. `constrainPathsEdit` picks the copy that still forms the segment, and `remapConstraints` takes the edited path as an optional third argument to do the same.
  
  <!-- entry: fix api -->
- ce220be: `ringsToPath` (`@weasel-js/geom/booleans`) unions self-overlapping rings into one path, filling wherever they wind round a point.
  
  <!-- entry: api new -->
- 78da1db: `withCorners(path, entries)` sets many corner specs at once, as `withCorner` sets one, copying the corner array once.
  
  <!-- entry: api -->
- 6dcdc06: `writeAnchorField` takes an optional list of `AnchorSymmetry`s and moves each written anchor's or handle's images with it. `translateEachSymmetric` is `translateAnchorsSymmetric` with a delta of its own for each anchor.
  
  <!-- entry: api -->
- 290a71a: Anchor links can span parallax planes and preserve alignment from the view where they were created.
  
  Links made by the anchor gesture save the mapping automatically. Code that constructs a link can supply a reference frame through the optional projections argument in its options.
  
  <!-- entry: fix new api data -->
- 764ae04: `pathMapFor(from, to)` finds the affine map taking one path onto another, and `isPathMove` says whether it is a plain move.
  
  A move comes back as `[1, 0, 0, 1, dx, dy]` exactly, so something measured from `from` can be shifted onto `to` rather than measured again.
  
  <!-- entry: api -->

### Patch Changes

- 235725e: `writeAnchorField` with a `by` amount and a symmetry adds the amount once to a handle when the anchor and its image are both selected.
  
  <!-- entry: fix -->
- 6a0b9fb: `writeAnchorField` under a symmetry moves every selected handle by its own entry, so the result no longer depends on the order the selection lists anchors in.
  
  <!-- entry: fix -->
- 9e13b92: `writeAnchorField` leaves a handle, and the smooth handle opposite it, where they are when its length or angle is entered at the value it already has, and a new length keeps the handle's direction exactly.
  
  <!-- entry: fix -->
- dea21a1: `writeAnchorField` under a symmetry sets every selected anchor to a typed position, so a selected mirror partner already at that value stays there instead of moving to its image.
  
  <!-- entry: fix -->
- c553274: `writeAnchorField` and `translateEachSymmetric` report no change when a symmetry holds the anchor where it is, as a typed x on an anchor a mirror fixes.
  
  <!-- entry: fix -->
- b4fe694: Anchor edits ignore an anchor or segment index that is not a whole number. `deleteAnchorsAt` deletes nothing for `1.5` rather than its neighbor, `insertAnchorOnSegment` returns -1, and `locateAnchor`, `anchorAt`, `flatAnchorIndex`, and `segmentEnds` find nothing.
  
  <!-- entry: fix -->
- 8223ddb: `anchorSymmetry` answers `null` for a path whose segments do not map onto its own. An open path whose mirror image joins the same points in another order is no longer taken as symmetric.
  
  <!-- entry: fix -->
- c0e1cfd: `anchorSymmetry` pairs a path whose subpaths meet at a point its transform maps onto itself, such as two mirrored strokes sharing a point on the axis, rather than answering `null`.
  
  <!-- entry: fix -->
- 003e22f: `anchorSymmetry` answers `null` for a path whose corner cuts do not mirror, such as a square rounded at one top corner and sharp at the other, so edits to it are no longer mirrored.
  
  <!-- entry: fix -->
- c0e1cfd: `anchorSymmetry` marks an anchor flipped when its segments land backward on their images, so under a mirror, dragging a handle that sits on its anchor moves the opposite handle to its reflection.
  
  <!-- entry: fix -->
- 052fab1: An anchor edit that moves a path with no origin far from 0 keeps its points exact. `anchorsToPath` measures the result from an origin of its own when the path it reshapes has none.
  
  <!-- entry: fix -->
- 46da93d: `ArapSolveOptions.iterations: 0` is documented as skipping the local/global rounds only. The injective pass still runs unless `injectiveIterations` is 0 too.
  
  <!-- entry: rank=-1 fix -->
- 4ccd4a5: `createArapSolver` moves a vertex no triangle uses: to its target when it is pinned, and with the pins as a whole when it is not.
  
  <!-- entry: fix -->
- 44d50d2: An ARAP solve's trace reports an injective pass that ends still tangled under the pass's last round, not one past the round cap.
  
  <!-- entry: fix -->
- ec9c64d: `arcRun`'s arriving heading at the end of a curve whose last handle sits on its end points along the curve, not back against it.
  
  <!-- entry: fix -->
- 45213e3: `bendAlongPath`'s `fit: 'natural'` is documented as wrapping a shape longer than a closed spine round it again, as it does; only past an open spine's end does the shape run on straight.
  
  <!-- entry: fix -->
- 5b150cd: Bending a segment from a point near one of its ends moves that point all the way with the pointer, rather than lagging behind it.
  
  <!-- entry: fix -->
- 5afa705: `bendSegmentSymmetric` answers `false` for a grip naming a segment the set no longer has. It used to throw or bend another subpath's segment, where `bendSegment` answers `false`.
  
  <!-- entry: fix -->
- d7c52a8: `bendSegmentSymmetric` bends the mirrored arc of a two-anchor oval whose ends lie on the mirror, rather than averaging the bent arc with its own reflection.
  
  <!-- entry: fix -->
- c1d60f2: Curved path booleans cut a cubic at its self-crossing wherever the loop sits on the curve, including a loop entirely in one half of it.
  
  <!-- entry: fix -->
- b5ba2e2: Path booleans keep a small hole in a path that lies far from the origin, where rounding could read it as filled.
  
  <!-- entry: fix -->
- bd76124: `trianglesToPath`, the knife, and the path booleans handle contours of hundreds of thousands of points without throwing a `RangeError`.
  
  <!-- entry: fix -->
- 9d8269b: `boundsOfCoords` and `aabbOfPoints` answer null when every value on an axis is NaN, rather than a box from Infinity to -Infinity.
  
  <!-- entry: fix -->
- 4917835: Bounds count a subpath that is only a move and a close, such as `M5 5 Z`, at its point, where it strokes a dot.
  
  <!-- entry: fix -->
- e059bbf: `boundsOfPaths` skips a path that draws nothing rather than stretching the union out to (0, 0), and answers `null` when no path draws.
  
  <!-- entry: fix -->
- 4a7fc10: `joinSubpathEnds`, and Bridge with it, changes nothing when the tension is not a number or would make a handle too long for a finite coordinate.
  
  <!-- entry: fix -->
- 1c51903: `PathBuilder.setOrigin` on a path that opens without a move keeps each corner on the anchor it was set on.
  
  <!-- entry: fix visual -->
- 1c51903: `PathBuilder.setOrigin` on a path that opens with a close draws no dot at the old origin.
  
  <!-- entry: fix visual -->
- 3efeb7f: A BVH's `queryBox`, `queryPoint`, and `queryHalfSpaces` visit nothing for a query with a `NaN` or missing coordinate, as `raycast` already did, rather than every key in the tree.
  
  <!-- entry: fix -->
- 6b5abc0: A BVH `raycast` given a negative `tMax` hits nothing when the direction has an infinite component, as it already did for a finite direction.
  
  <!-- entry: fix -->
- 43d0401: When a polygon boolean has to retry on snapped coordinates, its coarsest snap no longer merges vertices that are distinct in float32.
  
  <!-- entry: rank=-1 fix -->
- 08efae5: A closed path track's open `nearest` unwraps about an `about` any number of laps away, so a drag carried around a closed path row for several laps keeps going instead of jumping back a lap.
  
  <!-- entry: fix -->
- 19b3165: `solveConstraints`'s `tolerance` option says that `converged` is judged at no tighter than `CONSTRAINT_TOLERANCE`.
  
  <!-- entry: rank=-20 internal -->
- 56203c4: A constraint solve no longer reports failure when anchors joined through a chain of `coincident` constraints meet.
  
  A collapse that only a skipped `coincident` would join is reported.
  
  <!-- entry: fix -->
- 7ed67ce: `solveConstraints` solves constraint groups of very different sizes that each hold alone, so it agrees with `conflictingConstraints`.
  
  A group the joint solve leaves failing now solves again on its own; `maxIterations` applies to that second solve as well.
  
  <!-- entry: fix -->
- 4b5e5f8: A constraint that cannot apply no longer makes a solve nudge the anchors and handles an edit held.
  
  This covers `solveConstraints`, `constrainPathEdit` and `constrainPathsEdit`, for example with a `tangent` on an anchor that lost a handle.
  
  <!-- entry: fix -->
- 130cf9f: Constraint edits keep a constraint naming an anchor its path lacks, and list it in `unsatisfied`.
  
  `constrainPathEdit` and `constrainPathsEdit` used to drop it from the constraints they return.
  
  <!-- entry: fix -->
- a5daff9: A constraint with a `NaN` length or a non-finite anchor is reported in `unsatisfied`, and the rest still solve.
  
  <!-- entry: fix -->
- 5fedfa6: `constrainPathsEdit` holds an untouched path's anchor still when its `onPath` constraint already failed.
  
  <!-- entry: fix -->
- 28d1e48: A `tangent` still turns a handle that only moved with its anchor, when storing the path rounds the two apart.
  
  <!-- entry: fix -->
- b4b8a8c: A path whose constraint solve moves nothing comes back as the same object.
  
  `solvePathConstraints` and `constrainPathsEdit` used to rebuild it when a handle sat far from its anchor's magnitude.
  
  <!-- entry: fix -->
- b6bfd02: Growing or shrinking a region, and offsetting a shaped corner, read which side of a contour is filled from beside the contour itself, so a separate shape close by no longer reverses which way it moves.
  
  <!-- entry: fix visual -->
- 1764394: The cubic Bezier, quadratic Bezier, and Spiro curve representations answer NaN at a NaN parameter, as NURBS does, rather than throwing.
  
  <!-- entry: fix -->
- f06144c: `deleteAnchorsAt` on an open path's end anchor drops the new end's control from the removed segment, so the anchor fields no longer show a handle that saving would drop.
  
  <!-- entry: fix -->
- 6fa569f: `polylineFromPoints([])` returns a path that draws nothing, which bounds skip, rather than a point at the origin.
  
  <!-- entry: fix -->
- 9396678: `fitEulerSegment` meets end angles up to a half turn from the chord, no longer pulling them in past 171 degrees.
  
  <!-- entry: fix visual -->
- 9be7c08: A boolean on a large even-odd path whose outline crosses itself, such as a finely flattened star, leaves the regions it winds around twice empty.
  
  <!-- entry: fix -->
- ae3be06: `everyNthAnchor`, and Select Every Nth Anchor with it, counts from each subpath's first anchor when no selected index is an anchor of the path, as an undo that shortened the path leaves.
  
  <!-- entry: fix -->
- 5b98948: `extendPathEnd` appends a straight piece that turns off a straight end as a corner.
  
  It grows the end in place only when the piece carries straight on.
  
  <!-- entry: fix -->
- ea41cab: `pathFaceArrangement` and the curve booleans count a region covered 32,768 times or more as covered, where its winding used to wrap around.
  
  <!-- entry: fix -->
- a109a56: `pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` that is not a positive finite number when given no paths too, as it does for any other input.
  
  <!-- entry: fix -->
- 3a680c5: `pathFaceArrangement` finds every face of small shapes that lie far from the origin.
  
  <!-- entry: fix -->
- a2ba849: `pathFaceArrangement` places curve crossings on the curves for shapes far from the origin, as it does near it.
  
  <!-- entry: fix -->
- 62f9a26: `pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` too fine to flatten within 1024 chords a segment, and names the finest it can honor.
  
  <!-- entry: fix behavior -->
- 71d675e: Splitting and boolean operations keep the outlines of a small shape that lies far from the origin.
  
  <!-- entry: fix -->
- 9c9a951: `simplifyPath` and `warpPath` refit a dense run at a tight tolerance several times faster, with the same result.
  
  <!-- entry: perf -->
- 36733f3: `fitPathToRect` lands a path measured from a far origin exactly on the target rect.
  
  <!-- entry: fix -->
- 157f8a1: `simplifyPath` and `warpPath` refit a nearly straight stretch along its end tangents, not as a line that turns a corner.
  
  <!-- entry: fix -->
- c161f4a: `simplifyPath` and `warpPath` can refit a run that doubles back with fewer anchors, finding longer stretches one curve holds.
  
  <!-- entry: fix -->
- c03815c: `simplifyPath` and `warpPath` keep a smooth run smooth where a tight bend makes the refit split it at its first sample.
  
  <!-- entry: fix -->
- 0bbc3ab: `flattenCubicWithArcLen` and `flattenQuadraticWithArcLen` measure arc length from the segment's own start, even when `out` already ends somewhere else.
  
  <!-- entry: fix -->
- 2b489d7: `resamplePath` keeps the direction of travel at a duplicated point on a run's end, rather than reading it as no direction at all.
  
  <!-- entry: fix -->
- 91f9faf: `asPolygonPath` keeps a rect far from 0 at its exact size, measuring its corners from an origin as the other path constructors do.
  
  <!-- entry: fix -->
- 071ee87: `bendAlongPath` stretches and places a shape by the contours it bends, so a lone move or a contour of no length in the shape no longer shifts or squeezes what it draws.
  
  <!-- entry: fix -->
- 6f83f7b: `bendAlongPath` keeps a shape within its tolerance round a sharp spine corner: the outer side meets in a miter and the inner side is cut back to where its legs cross.
  
  <!-- entry: fix visual -->
- 6f83f7b: `bendAlongPath` follows a short spine feature, such as a spike on a long spine, that falls between the samples a bent edge takes.
  
  <!-- entry: fix visual -->
- 6f83f7b: `bendAlongPath` bridges a gap between a spine's subpaths with a straight line, rather than a curve fit across the gap.
  
  <!-- entry: fix visual -->
- c2badc3: `bezierCubic.discriminators` no longer offers an in handle on the first anchor or an out handle on the last, which no segment reads.
  
  <!-- entry: fix -->
- 235ff32: A path boolean on small shapes far from the origin throws where it used to return them collapsed.
  
  <!-- entry: fix behavior -->
- a587725: A boolean of straight-edged shapes far from 0 keeps their small detail, its result measured from their origin.
  
  <!-- entry: fix -->
- c01741c: `nearestInSpan` returns the nearest point of a bounded face whose directions are oblique or repeated, so a snap to such a face lands at its true nearest point and accepts every point it covers.
  
  <!-- entry: fix -->
- f70f267: `boundsOfPath` and `boundsOfPaths` measure a rect with a negative width or height by the area it draws, with nonnegative extents.
  
  <!-- entry: fix -->
- e03b4a1: `boundsOfPath` leaves out a move that starts no drawn segment, so a trailing or isolated move no longer stretches a path's bounds, and `boundsOfPaths` skips a path of moves alone.
  
  <!-- entry: fix -->
- cb6d84c: `PathBuilder.build` under `autoOrigin` picks the origin for the points it holds at each build, so building a partial path no longer fixes the origin for points added later.
  
  <!-- entry: fix -->
- cb6d84c: A `PathBuilder` path whose first command is not a move keeps its start at the path's own (0, 0) when `setOrigin` or `autoOrigin` measures it from an origin.
  
  <!-- entry: fix -->
- cb6d84c: `PathBuilder.setOrigin(0, 0)` counts as setting an origin, so `autoOrigin` no longer picks another one at `build`.
  
  <!-- entry: fix -->
- b373545: `capsuleWithinPx` no longer reports a hit off the screen line a stroke band collapses to under a map that flattens it.
  
  <!-- entry: fix -->
- 75756cb: A curvature comb reads only the direction of a `CurvatureSource`'s tangent, so a short tangent no longer flattens its teeth, and a tooth at a cusp inside a curve stands nothing rather than the curvature beside it.
  
  <!-- entry: fix visual -->
- d5ec4f4: `conflictingConstraints` answers a set in which every member is needed for the conflict, even where dropping one member made another unneeded.
  
  <!-- entry: fix -->
- 36cf150: `constrainPathsEdit` holds a handle the edit dragged on a path stored far from 0, and turns the other handle of a `tangent` anchor to meet it.
  
  <!-- entry: fix -->
- 6a2f6a7: `solveConstraints` handles a chain of tens of thousands of `coincident` constraints without overflowing the stack.
  
  <!-- entry: fix -->
- a00865d: A constraint naming an empty slot of the point array is reported as not applying, rather than throwing. This holds for `constraintApplies`, `unsatisfiedConstraints`, and `solveConstraints`.
  
  <!-- entry: fix -->
- f5e8d80: A `length` constraint with a negative length no longer applies. The solve reports it unsatisfied, as it does a non-finite one, and it no longer excuses a segment's collapse.
  
  <!-- entry: fix -->
- cc788d9: An `onPath` constraint holds on a curved segment whose ends meet, as long as its handles still give the curve extent.
  
  <!-- entry: fix -->
- 22ee757: A `coincident` or `onPath` constraint holds when its miss, as a distance, is within the tolerance, as for `fixed`.
  
  <!-- entry: fix -->
- 16c4db0: `solveConstraints` reports a conflict when it holds only by collapsing a segment longer than `CONSTRAINT_TOLERANCE`.
  
  <!-- entry: fix -->
- c70de5b: A corner beside one already clamped by its other edge cuts into all the room that neighbor leaves, and its frame's `maxTrim` reports that room, rather than both reserving the neighbor's full requested radius.
  
  <!-- entry: fix visual -->
- 630b687: A rounded corner cut into a curve rejoins it in the curve's direction of travel, rather than arriving backward where the edges' tangents meet past the cut.
  
  <!-- entry: fix visual -->
- d75322b: A corner is cut on the first anchor of a subpath closed by an explicit line back to its start. A spec on the coincident last anchor applies there too.
  
  <!-- entry: fix visual -->
- 365bd98: `cornerShapePoint` returns the frame's start and end exactly at fractions 0 and 1 for a sharp superellipse, rather than a point partway across the corner.
  
  <!-- entry: fix -->
- 132d279: `cornerShapePieces` draws a nearly square superellipse as a right angle only when that is within the `tolerance` it is given, rather than within the default tolerance whatever was asked.
  
  <!-- entry: fix -->
- cb9e363: `offsetPath` keeps a bevel corner editable under miter joins, its trace from `offsetCornerTraces` now on the bevel's own offset line.
  
  <!-- entry: fix -->
- 12edc09: `offsetCornerTraces` reads an open subpath's corners as the closed outline an offset grows, whatever its open-fill rule, so offsetting an unfilled open outline keeps its corners editable.
  
  <!-- entry: fix -->
- 0c6c5eb: `offsetCornerTraces` tells a convex corner from a concave one at a nearly flat apex whose far edge lies close by, so an offset keeps such a corner editable.
  
  <!-- entry: fix -->
- 593bcce: A path whose first subpath opens with no move keeps its corner shapes: the corners on the rest of the path draw, rather than every corner in the path drawing sharp.
  
  <!-- entry: fix -->
- 4ff3e21: Expanding a path's corners keeps a line drawn back to its subpath's start as a line of its own, so a per-anchor array such as `vertexColors` keeps that anchor's value through `remapPerAnchor`.
  
  <!-- entry: fix visual -->
- 6e58790: Corner specs stay on their anchors when a closed subpath's last anchor is moved onto its first.
  
  <!-- entry: fix visual -->
- ce220be: `trianglesToPath` and `ringsToPath` find the outline of a long, thin shape several times faster, with the same result.
  
  <!-- entry: perf -->
- f11afe8: Merging and growing a region find every place two curves cross, including two crossings close together, and no longer report curves that pass near each other without meeting.
  
  <!-- entry: fix -->
- 0330c79: `cubicBezierEasing` solves a curve to within 1e-7 where it flattens near an end, as browsers do, rather than to about 1e-4.
  
  <!-- entry: fix -->
- 89bd000: `pathToCubicContours` drops a rect's sides of no length, as it does a polygon's, so a rect of no width gives two segments and one of no size gives no contour unless `keepDots` keeps it.
  
  <!-- entry: fix -->
- a422b8c: `curvatureComb` and `combTeeth` throw a `RangeError` for a `samplesPerSegment` that is not a finite number, rather than running until memory runs out.
  
  <!-- entry: fix behavior -->
- 80cb16d: `splitPathBySegment` and `splitPathByPolyline` cut a shape whose longest side is a cubic with a cusp at its middle, rather than returning `null`.
  
  <!-- entry: fix -->
- d269522: `splitPathByPolyline` and `snipPathByPolyline` cut a path at a joint of the cut only where it passes through to the cut's other side.
  
  A path that only touches a joint is left uncut, and one that crosses the cut at a joint while just grazing one segment's line is now cut.
  
  <!-- entry: fix -->
- d742380: Deleting anchors keeps a lone point elsewhere in the path, and a deletion that leaves only such a point goes ahead instead of being refused.
  
  <!-- entry: fix -->
- 3419d10: `directionMarks` marks a cubic that stands still at its middle and has no chord, such as one running out and back onto its start, heading the way it leaves the turn, where it gave that segment no mark.
  
  <!-- entry: fix -->
- 9122e16: `directionMarks` marks a segment of any nonzero size, such as a line 1e-10 long, judging whether it stands still against its own size, where it dropped every segment shorter than 1e-9 units.
  
  <!-- entry: fix -->
- 20fae43: `puckerBloatPath` moves a dot, a subpath drawn by segments of no length such as `M0 0 L0 0`, as one anchor, where it pushed the dot's coincident handles away and drew a stroke. `roughenPath` gives a dot one offset and keeps it a dot, where it offset each of its samples separately and joined them into a zigzag.
  
  <!-- entry: fix -->
- d9f7690: `zigzagPath`, `roughenPath`, and `puckerBloatPath` keep a subpath with no segment, a lone `M`, where it was, where they dropped it.
  
  <!-- entry: fix -->
- 90ae00b: `drapeBand` covers only the stretches within the radius, leaving out the middle of a long edge between two selected anchors, follows a segment curved since it was measured, and draws nothing at a radius of zero.
  
  <!-- entry: fix visual -->
- d9b49c7: `measureAnchorPath` throws a `RangeError` for a `samples` count that is not a finite number, rather than measuring every curve as length zero.
  
  <!-- entry: fix behavior -->
- e20575a: `fitAffine` fits distinct points far from the origin, such as two points one unit apart at x = 1e13, rather than answering null.
  
  <!-- entry: fix -->
- 3a2f55b: `fitCubicWithTangents` throws a `RangeError` for no samples or a `passes` that is not a whole number of at least 0, where it returned undefined control points or never returned. A fit whose two handle lengths cannot be told apart, such as an out-and-back run with one interior sample, takes the least-norm lengths that fit the samples rather than handles of no length.
  
  <!-- entry: fix -->
- dd5cc9b: `fitCubicWithTangents`, and so `schneiderFit`, `simplifyPath`, `resamplePath`, and corner fitting, holds a handle whose best length falls below its floor at that floor and solves the other handle again given it, where both handles fell back to a third of the chord and the fit missed samples the other handle alone could reach.
  
  <!-- entry: fix -->
- 48c7907: A path hit-tested at a tolerance that follows the zoom keeps only its last few flattenings rather than one for every zoom it was tested at.
  
  <!-- entry: fix perf -->
- fb2ce02: `growRegion` closes in a hole drawn as a single closed curve, instead of growing it the way the outer contour winds.
  
  <!-- entry: fix visual -->
- 17af6d8: A polygon path's hit tests count its outline in, as a rect path's do, so a box flush with a shape's edge is contained in it.
  
  `pathContainsPoint`, `pathContainsRect`, `pathContainsPolygon`, `pathIntersectsRect`, `pathIntersectsPolygon`, `polygonContainsPath`, and `polygonIntersectsPath` answer the same for a rect path and the same square as a polygon, and a lasso meets a stroke lying along its edge.
  
  <!-- entry: fix -->
- 62c9b15: The region hit tests read a path's fill as its fill rule resolves it, so a contour that bounds no edge of the fill no longer decides them.
  
  A same-direction contour nested under `nonzero` no longer keeps `pathContainsRect` and `pathContainsPolygon` from containing the region around it, and two coincident contours under `evenodd`, which fill nothing, no longer meet a region in `pathIntersectsRect`, `pathIntersectsPolygon`, or a filled `polygonIntersectsPath`.
  
  <!-- entry: fix -->
- b3167a4: `intersectFlats` reports no intersection for flats farther apart than a very small tolerance, where the squared gap used to round to zero.
  
  <!-- entry: fix -->
- c6fd713: `joinPaths` drops the first part's leading closes as it drops a later part's. A first part that opened with a close and was re-measured from the joined origin gained an `M` before that close, which drew a dot.
  
  <!-- entry: fix -->
- f2cc6e3: `joinPaths` gives a part that opens with a drawing command an `M` at its own start, so it no longer draws on from where the part before ended, and drops a later part's leading closes, which closed the part before. `originFor` halves a path's bounds before adding them, so points near the top of the double range no longer get an infinite origin.
  
  <!-- entry: fix -->
- ea9cd5c: `kneadPath` bends a long segment wherever the brush overlaps it, including between its ends far from either anchor.
  
  <!-- entry: fix -->
- 40548d2: `solveLeastSquares` solves for the finite columns alone when it is given a non-finite one, rather than returning NaN for them.
  
  <!-- entry: fix -->
- d3d177e: `lerpCorners` grows a corner's radius smoothly between a keyword and the number that spells the same shape, and from a corner stored with no radius as from a sharp one, rather than jumping at the midpoint.
  
  <!-- entry: fix visual -->
- 47c7e5f: A lone moveTo point no longer counts in a path's lasso hit tests, matching its stroke tests, so a stray `M` neither hits nor stops a lasso containing the path.
  
  <!-- entry: rank=-5 fix -->
- 7951359: `measurePath` measures a short curved path by its length and stations along it under a coarse `flattenTolerance`, rather than as a single point of length zero.
  
  <!-- entry: fix -->
- 98b9e27: `measurePath`'s `nearest` finds the nearest station on the curve itself, so a point lying on a curved path answers at distance zero whatever the `flattenTolerance`.
  
  <!-- entry: fix -->
- abd6b63: `mergeRegion` cuts a long edge where another edge crosses it close to its end, so the merged outline keeps a small shape crossing near the corner of a much larger one.
  
  <!-- entry: fix -->
- 6ffedb8: `mergeRegion` cuts a curve where it crosses itself, so a looping curve's lobes come out as separate outlines rather than kept or dropped whole.
  
  <!-- entry: fix -->
- 7a13a3c: `mergeRegion` treats a cubic whose handles lie on its chord as the straight edge it draws, so an edge written once as a line and once as such a curve appears once in the outline.
  
  <!-- entry: fix -->
- 9aa5310: `meshGridOver`, `meshGridFrom`, `clothOver`, and `resizeCloth` throw a `RangeError` for a row or column count that is not finite.
  
  <!-- entry: fix -->
- 874ca3e: `trianglesToPath` keeps a small mesh far from the origin in shape when its coordinates are doubles rather than float32 values.
  
  <!-- entry: fix -->
- 97009f1: The named easings (`easeInQuad` … `easeInOutBounce`, `EASINGS`) are the curves `@msb235/blits` runs under those names.
  
  A named curve plays the same in weasel as on blits' GPU path. blits stores each as a CSS cubic-bezier within 0.003 of Penner's function, or as `linear()` points within 0.001 where no cubic fits, so values move by up to that much: easeInOutCubic by 0.0026 at most, every other curve by under 0.001. Each still starts at exactly 0 and ends at exactly 1. geom now depends on `@msb235/blits`.
  
  <!-- entry: behavior -->
- 2cbe717: `nearestOnPath` no longer lands on the close of a subpath that is a lone point, which draws nothing.
  
  <!-- entry: fix -->
- 6007b07: A closed subpath of one anchor with a handle, a cubic looping back to that anchor, counts as the segment it draws: `segmentEnds` names it, so `directionMarks` marks it, `segmentsBetweenAnchors` and `convertSegments` select and convert it, `poiseLines` gives it a grip, `insertAnchorOnSegment`, `bendSegment`, `addExtremaAnchors`, `curvatureComb`, `kneadPath`, and `nearestSegmentT` reach it, and `resamplePath` spreads anchors round it, where all of them passed it by. `bendSegment` leaves such a loop's handles as the bend sets them even when its anchor is smooth.
  
  <!-- entry: fix -->
- 0a81c70: `pathCrossings` and `crossingStops` no longer report where a closed subpath drawn as one cubic closes as a crossing of itself.
  
  <!-- entry: fix -->
- ef76a81: `pathFromD` ends a path at a coordinate past the double range, such as `1e400`, as SVG does, rather than dropping it and reading the numbers after it one slot early.
  
  <!-- entry: fix -->
- 6a0e8ae: `pathEndAnchorIndex` answers -1 for an end on a closed subpath or one of fewer than two anchors, as `pathEndFrame` and `tugPathEnd` reject it, where a stale end resolved to an anchor of a closed subpath.
  
  <!-- entry: fix -->
- 80aa39b: `pathToD` writes nothing for a close with no subpath open, where a leading close exported as `M0 0Z` and drew a dot under a round cap, and opens at the path's origin only before its first drawing command. `forEachSegment` keeps the pen at the start it is given through such a close, rather than moving it to (0, 0).
  
  <!-- entry: fix -->
- 585e046: `pointAtLength` on a segment with no length answers its curved neighbor's direction where they meet, not that curve's chord.
  
  <!-- entry: fix -->
- 1b31300: `poiseLines` leaves out a segment whose handles' offsets cancel, such as a symmetric S-curve, whose grip no scale could move. `equalizeSegmentHandles` uses the corner where the handle lines cross only when it lies at or past both handle tips, as documented, and otherwise gives both handles their mean length.
  
  <!-- entry: fix -->
- 893ce2b: `reachToMeet` puts the end exactly where its search met the stroke, on the same curve it searched, rather than on a curve redrawn for that length, which on a wide arc fell short of the stroke or past it. It now meets the end's own last segment where the extension curls back across it, reads a nearly straight `'curvature'` end as straight with no `maxDistance`, as it does with one, and measures its touching threshold from the path's origin, so a stroke just ahead of an end far from zero is no longer skipped.
  
  <!-- entry: fix -->
- 5b1e243: A trimmed rect stroke whose visible window closes on a corner no longer hits near that corner.
  
  <!-- entry: fix -->
- 17af6d8: `pathIntersectsRect` and `pathIntersectsPolygon` count an open line the path draws, as `polygonIntersectsPath` does.
  
  <!-- entry: fix -->
- f91fb61: `stationsAlongPath` and `repeatAlongPath` place at most 100,000 copies (`MAX_COPIES`), with a warning, where a very fine spacing threw `Invalid array length`. A `spacing` of `Infinity` places one copy on an open path and none round a closed one, and an even spread of copies wider than an open path stacks them at its middle rather than laying them in reverse.
  
  <!-- entry: fix -->
- 90080b7: `stationsAlongPath`, and so `repeatAlongPath` and the `repeatAlong` effect, keeps the copies of a run cut at `MAX_COPIES` where the whole run would have put them under any `align`, where a centered or end-aligned cut run slid toward the end. A lone copy wider than its open path sits at the path's middle, as several such copies already did, where it hung off the path's end.
  
  <!-- entry: fix -->
- df40058: `resamplePath` takes time in proportion to a run's length, not its square: 12,000 joined segments take 60 ms, not 3 seconds.
  
  <!-- entry: perf -->
- 9599b26: Restoring corners after a boolean, trim, or cut checks a straight edge along its length against the corner it would fold into, so a bevel whose ends match a round corner's stays a bevel.
  
  <!-- entry: fix -->
- 7ee1344: Restoring corners never folds away an anchor that already holds a corner shape, so the result keeps the corners it had.
  
  <!-- entry: fix -->
- 60c9b36: Restoring corners still folds an intact corner on a contour where another corner's edge cannot reach its anchor; only that other corner stays expanded.
  
  <!-- entry: fix -->
- 60c9b36: Restoring corners folds two corners whose cuts meet at one point, as on the short side of a rectangle whose corner radius is half its width, rather than leaving one of them expanded.
  
  <!-- entry: fix -->
- 60c9b36: Restoring corners judges a corner on each contour it folds on, so one that folds wrongly on one contour stays expanded there even where the same corner folds cleanly on another.
  
  <!-- entry: fix -->
- 8987fc4: `reversePath` keeps the corner spec on the end anchor of a contour closed by its own segment back onto its start, where the reversed contour took the start's spec there and the closing anchor's was lost.
  
  <!-- entry: fix -->
- 08971c3: Joining two subpaths at an end that turns one of them around keeps each handle's per-point values, such as skin weights, on that handle.
  
  <!-- entry: fix -->
- 6dec085: `editAnchorSetTracked` marks the anchors of a reversed one- or two-anchor loop `reversed`, as it does on any other subpath.
  
  <!-- entry: fix -->
- 93015b5: `rotatePathAbout` keeps a narrow rect's width when it is rotated, where its corners used to be stored before the turn and could round onto each other.
  
  <!-- entry: fix -->
- 4d7167b: `segmentBetween` answers the closing curve of a one-anchor loop, so an `onPath` constraint on the loop survives other edits.
  
  <!-- entry: fix -->
- c2a38a8: `segmentLength`, `segmentTAtLength`, and arc-length positions measure a curve with coordinates near the double range's limit, which read `Infinity` once its derivative overflowed.
  
  <!-- entry: fix -->
- 37770de: `segmentLength` and `segmentTAtLength` measure a segment whose squared speed overflows or underflows, such as a line 1e160 long, rather than reading it as infinite or short. `segmentLength` over a reversed interval reads the forward length negated on a curve, as it already did on a line, where a curve read 0.
  
  <!-- entry: fix -->
- abf0f92: `segmentLength` measures a segment so small that its squared speed underflows to exactly zero, such as a line 1e-200 long, where it read 0.
  
  <!-- entry: fix -->
- 9dc487b: A trimmed stroke whose visible window is a short stretch of a coarsely flattened curve can be hit.
  
  <!-- entry: fix -->
- b6faff4: `simplifyAnchorsAt` keeps a closed subpath's seam on its first anchor when a run that passes through it keeps that anchor, where the seam moved to the run's last anchor.
  
  <!-- entry: fix -->
- 5bbf9d0: `simplifyPath` keeps the corner setting stored on an open subpath's first or last anchor when the anchor beside it sits on the same point, where the start took the next anchor's setting and the end the one before's.
  
  <!-- entry: fix -->
- 946756f: `resolveSnap` finds the move nearest the pointer on screen, so in a view that scales x and y apart a guide within reach on screen snaps rather than being judged by its nearest point in world units.
  
  <!-- entry: fix -->
- a3d393a: `pathAwayFromAnchors` ends each kept run where the original path's rounded or cut corner meets its edge, so the still part of a path with corners no longer gains straight stubs out to the raw corner points.
  
  <!-- entry: fix -->
- 8dd4da4: `resolveSnap` combines a segment with another snap where they meet on the segment, even when the pointer is past the segment's end.
  
  <!-- entry: fix -->
- 41914d5: `resolveSnap` finds a target's combination with a fallback whatever order the candidates come in, so a grid point listed first no longer hides the target that would have shared the snap.
  
  <!-- entry: fix -->
- 7af0a0c: `snipPathAt` leaves every subpath but the snipped one as the path held it, where it rebuilt them from their stroke and dropped those that stroke nothing, such as a lone `M`.
  
  <!-- entry: fix -->
- d269522: `snipPathByPolyline` leaves a path uncut where it runs along the cut and returns to the side it came from.
  
  <!-- entry: fix -->
- 0639dd6: `fitCubicThroughDeletion` gives back the original cubic when the removed anchor came from a split near either end, by also trying the split its handles imply, where its search stopped at 0.02 and 0.98 and shifted the controls.
  
  <!-- entry: fix -->
- b15ae98: A closed spiro contour whose last point lands on its first now reads back with `spiroContoursOf`: `spiroToPath` folds that point's anchor into the first, as `pathToAnchors` reads it, and names the first anchor for it in `at`. `spiroContoursOf` returns null for an index that is not a whole number, where it threw. Inserting a spiro point on such a contour's last span puts it before the repeated point.
  
  <!-- entry: fix -->
- c424a2e: `spiroContoursFromControl` gives points that share a place their own kinds in order when an edit changes the point count, where every one of them took the first point's kind.
  
  <!-- entry: fix -->
- 159efeb: `spiroToPath` splits a segment into as many cubics as its `tolerance` needs, up to 1024 with a warning past that, where it stopped at 16 and missed the tolerance silently. A `tolerance` that is not positive and finite throws `RangeError`.
  
  <!-- entry: fix -->
- 0fc8159: `splitByClosure` puts a `Z` that closes no subpath on neither side, where a path holding only one came back as a closed path of a lone `Z`.
  
  <!-- entry: fix -->
- 839e36d: `splitSubpaths` and `splitByClosure` give a path's first subpath the `M` it implies when it opens without one, as they did every later one, so it keeps its start when reordered or joined. Adding that `M` no longer spreads the subpath into a call, which threw past the engine's argument limit on a long subpath.
  
  <!-- entry: fix -->
- 998a73a: Contour effects and corner cuts read a cubic's direction at a cusp or a reversal inside it as the way the curve travels on from there, rather than sideways or backward.
  
  <!-- entry: fix -->
- 575592b: Growing or shrinking a region tells a hole thinner than a ten-thousandth of its longest edge from the fill around it, so the hole shrinks as the region grows rather than growing with it.
  
  <!-- entry: fix -->
- 579d213: `transformPath` and `translatePath` move the implicit start of an origin-free path that draws before its first `M`: the result is measured from an origin where (0, 0) lands, where that start stayed behind and bent the first segment and the closing edge.
  
  <!-- entry: fix -->
- 19e93ae: `transformPath` maps a rotated or sheared rect's corners in doubles before writing them as a polygon, where it rounded them to float32 first and lost what the map could have kept, and a promoted rect honors `autoOrigin: false` as a polygon does.
  
  <!-- entry: fix -->
- f6f77a9: `transformPath` scales a rect's width and height directly under an axis-aligned map, where it differenced the mapped edges and a far-out rect could lose its size to rounding.
  
  <!-- entry: fix -->
- 8daff61: `transformPath` turns a rect into a polygon under a shear or rotation whose term is tiny but moves the rect's edges visibly across its extent, as a skewed pose's frame of a very tall or wide rect can.
  
  <!-- entry: fix -->
- a336b58: An open end whose last segment has no extent (a doubled end anchor) takes its heading from the segment before it, so `pathEndFrame`, `openPathEnds`, `tugPathEnd`, and `reachToMeet` treat it as an end that can grow, where it had no direction and could not be tugged.
  
  <!-- entry: fix -->
- 4b13bb9: `tugPathEnd` drops the end anchor's dangling handle when it continues the end with a straight piece, so the extension runs straight along the tangent where that handle bent it.
  
  <!-- entry: fix -->
- 395d783: `tweenPaths` and `prepareTween` match a shape's contours:
  
  - Auto-alignment picks one direction for every contour of the second shape, scored over the whole shape, where it reversed contours one by one and could turn a hole into fill at the tween's end.
  - A contour with nothing to match grows from or shrinks to the mean of all its anchors, an open one's last end included, where an open line grew from near its first end.
  - `startOffset` turns a closed contour of the second shape when the first's matching contour is open, as it does when both are closed.
  
  <!-- entry: fix -->
- bbb5adc: `unwarpPoint` converges along one axis when the point lies far from the origin along the other.
  
  <!-- entry: fix -->
- 393cc0e: `warpPath`'s `tolerance` says it holds where the warped curve is sampled, so a bend narrower than the samples' spacing can pass unseen.
  
  <!-- entry: fix -->
- 9684040: `withAnchorPoints` gives each changed anchor exactly the handles its new point has, so leaving one out straightens a segment.
  
  <!-- entry: fix -->
- 78da1db: `withCorner` on a closed contour's first anchor clears the spec at its straight closing line's end, so the spec written is the one drawn.
  
  <!-- entry: fix -->
- e31536e: `withCorner` throws a `RangeError` for an index that numbers none of the path's anchors, rather than padding its corner list without end for `Infinity`.
  
  <!-- entry: fix behavior -->
- 5ada1f9: `worldEditToStorage` under a pose whose `transform` flattens an axis returns a pose with no `transform` and no rotation, so `pathInWorld` draws the stored path where it was edited.
  
  <!-- entry: fix -->
- 8d428b1: A corner stored with no radius on a subpath's first anchor keeps it sharp even when the line closing the subpath back onto it carries a rounded corner.
  
  <!-- entry: fix visual -->
- 92912e1: `zigzagPath` pushes the points of a contour's leading segment that has no direction (a curve with every control on one point) off the contour's first normal, where they stayed on the outline and broke the alternation.
  
  <!-- entry: fix -->
- d16ac70: `zigzagPath` and `roughenPath` space the points they add to a curved segment evenly along its length, as documented, where they stepped its parameter evenly and bunched the points where the curve runs slow.
  
  <!-- entry: fix -->
- 3a7f4bf: `growRegion` caps a curve that stops and turns back along itself where it turns, as it does an explicit corner, rather than jumping across it.
  
  <!-- entry: fix visual -->
- aad3f67: `growRegion` fills a curved hole once the growth passes its center, rather than leaving a hole traced by the folded-over offset.
  
  <!-- entry: fix visual -->
- c5ee7ad: `growRegion` grows a path whose contours cross or overlap, such as a bow tie, without shrinking any part of its fill.
  
  <!-- entry: fix visual -->
- 80b332b: `growRegion` fills the overlap where two separate shapes wound opposite ways grow into each other.
  
  <!-- entry: fix visual -->
- 6e76552: `growRegion`'s round corners stay within its `tolerance` of the true circle at any distance.
  
  <!-- entry: fix visual -->
- 167360d: `growRegion` by less than its `tolerance` keeps straight sides straight, meeting them at their miter.
  
  <!-- entry: fix visual -->
- c492462: `growAnchorSelection` drops a selected index that is not a whole number, as it already drops one past the path's anchors.
  
  <!-- entry: fix -->
- a24b1a0: Corner expansion preserves zero-length segments in untouched subpaths.
  
  <!-- entry: fix -->
- a24b1a0: Corner expansion preserves the start of an origin-relative contour.
  
  <!-- entry: fix -->
- a24b1a0: Crossing detection includes the portions of doubling-back cubics beyond their endpoints.
  
  <!-- entry: fix -->
- a24b1a0: Crossing detection preserves both intersections of shallow curves.
  
  <!-- entry: fix -->
- a24b1a0: Crossing detection includes short perpendicular segments.
  
  <!-- entry: fix -->
- a24b1a0: Cubic endpoint tangents follow short nonzero handles.
  
  <!-- entry: fix -->
- a24b1a0: Curvature comb validates sample counts on straight paths.
  
  <!-- entry: fix -->
- a24b1a0: Drape band boundaries stay consistent when handles are added or removed.
  
  <!-- entry: fix -->
- a24b1a0: Negative uniform scaling preserves corner cuts.
  
  <!-- entry: fix -->
- a24b1a0: The keepDots option applies to stationary curved segments.
  
  <!-- entry: fix -->
- a24b1a0: Crossing detection deduplicates independent intersections efficiently.
  
  <!-- entry: fix perf -->
- a24b1a0: Crossing detection includes intersections close to both line starts.
  
  <!-- entry: fix -->
- a24b1a0: Corner edits reject anchor slots that cannot be expanded.
  
  <!-- entry: fix -->
- a24b1a0: Fair Anchors applies small visible edits far from the world origin.
  
  <!-- entry: fix visual -->
- a24b1a0: Add Extrema skips stationary points where the curve keeps moving in the same direction.
  
  <!-- entry: fix visual -->
- a24b1a0: Knead detects shallow curves that enter the brush between endpoints.
  
  <!-- entry: fix visual -->
- a24b1a0: Fairing preserves handle direction when changing handle length.
  
  <!-- entry: fix visual -->
- a24b1a0: Add Extrema retains a sharp anchor at a cusp.
  
  <!-- entry: fix visual -->
- a24b1a0: Retracting a short handle applies the edit.
  
  <!-- entry: fix visual -->
- a24b1a0: Growing exactly canceling contours keeps their overlap unfilled.
  
  <!-- entry: fix visual -->
- a24b1a0: Grazing Knead strokes can insert an anchor within the brush.
  
  <!-- entry: fix visual -->
- a24b1a0: Cubic fitting accepts points lying on the fitted curve.
  
  <!-- entry: fix visual -->
- 35a4a6b: `joinSubpathEnds` bridges ends with a straight segment even where an open end still carries a handle pointing past it.
  
  <!-- entry: fix -->
- c0d1f3c: `joinSubpathEnds` answers false, changing nothing, when either end names an empty subpath.
  
  <!-- entry: fix -->
- 65d59fa: Merging coincident ends with `joinSubpathEnds` no longer bends a straight segment with a leftover handle.
  
  <!-- entry: fix -->
- 20eb327: A curved join from `joinSubpathEnds` leaves an end along its last handle however short that handle is.
  
  <!-- entry: fix -->
- 69ce603: Closing a two-anchor run whose ends coincide with `joinSubpathEnds` merges them into one anchor, as it does for a longer run.
  
  <!-- entry: fix -->
- f949136: `splitPathByPolyline` cuts two chords of the cut that cross at a bend in one of them as two cuts, so a cross-shaped cut through a square returns four pieces.
  
  <!-- entry: fix -->
- 3da9177: `splitPathByPolyline` keeps a hole that sits close to a curved edge in the piece holding it, rather than filling it.
  
  <!-- entry: fix -->
- 5d224da: `splitPathByPolyline` cuts a cap off a hole along a cut that leaves the hole and comes back to it, leaving the rest of the shape with the widened hole rather than filling it.
  
  <!-- entry: fix -->
- 00c4092: `splitPathByPolyline` keeps a hole inside an untouched island with that island, where the piece around it used to fill it.
  
  <!-- entry: fix -->
- 97bb952: `splitPathByPolyline` cuts out a loop the cut closes by coming back to one of its own points or landing on its own earlier track, as it did for a loop closed by a crossing.
  
  <!-- entry: fix -->
- d29661c: `lengthAtCurve` floors a fractional `run` as it floors `segment`, and answers NaN for a NaN field, rather than throwing.
  
  <!-- entry: fix -->
- 15acb02: `lengthTable` throws a `RangeError` for a curved segment whose controls are not one or two whole points, rather than measuring it as some other curve.
  
  <!-- entry: fix behavior -->
- 29c5220: The marker builders keep their shape far from 0.
  
  `circlePath`, `squarePath`, `rectMarkerPath`, and `roundRectPath` measure their coordinates from an origin of their own, as `PathBuilder.autoOrigin` does.
  
  <!-- entry: fix visual -->
- 47d6c8d: `mergeRegion` merges a short straight edge lying along a long one at a very slight tilt, where it threw a `TypeError`.
  
  <!-- entry: fix -->
- 7efe4b8: `trianglesToPath` counts a triangle given twice in opposite winding as one triangle far from the origin too, rather than letting the two cancel to nothing.
  
  <!-- entry: fix -->
- 083a89c: `trianglesToPath` no longer joins float32 triangles across a narrow gap far from the origin, or across any gap when the vertex list holds a far-off vertex no triangle uses.
  
  <!-- entry: fix -->
- 1f3a9b7: `trianglesToPath` finds no crossing between two mesh edges that pass apart when one of them is very long.
  
  <!-- entry: fix -->
- 083a89c: `trianglesToPath` keeps a thin triangle whose apex lies within rounding distance of its base, rather than folding the apex into the base and returning nothing.
  
  <!-- entry: fix -->
- 6314f2e: `nearestOpenEnds` counts a lone anchor as an open end, as `subpathEndAt` does. Joining two paths at their nearest ends can join onto a lone point.
  
  <!-- entry: fix -->
- 6259627: Path booleans read a large nonzero path whose rings cross by its winding, so where an opposed ring overlaps another, the overlap stays empty.
  
  <!-- entry: fix -->
- 7f91ea7: An offset outline keeps a corner clamped to fit a short edge as a corner. `offsetCornerTraces` resizes it from the cut it draws, not from its stored radius.
  
  <!-- entry: fix -->
- cfe0930: An offset outline far from 0 keeps its corners as corners. `offsetCornerTraces` measures each trace from an origin, so its cut is exact rather than rounded to float32.
  
  <!-- entry: fix -->
- 18ad12d: An open path track's open `nearest` runs on straight past its ends, as its open `at` does, so a drag past the end round-trips.
  
  <!-- entry: fix -->
- 4531393: Growing a region no longer hangs on a path holding a closed out-and-back curve. `outsideSide` answers `null` for a contour whose longest segment has no tangent at its middle.
  
  <!-- entry: fix -->
- 324c853: `pathCrossings` reports a crossing at a path's vertex once, not once for each segment meeting there, so a trim at that point gets one cut.
  
  <!-- entry: fix -->
- a4bb652: `pathEndFrame`, `tugPathEnd`, and `extendPathEnd` read an end that repeats its last anchor many times without running out of stack.
  
  <!-- entry: fix -->
- 1a6730a: `pathFromD` stops at numbers after a closepath (`Z 5 5`) and warns, as SVG does, instead of drawing the commands after them.
  
  <!-- entry: fix visual -->
- 64fc9f3: `pathFromD` draws nothing, and warns, for path data with numbers or punctuation before its first command, as SVG renders it.
  
  <!-- entry: fix -->
- 554d124: `pathMerge` keeps inputs whose keys are `NaN` apart, as its documented `===` comparison says, rather than uniting them.
  
  <!-- entry: fix -->
- 13b7e27: Anchor snap targets are a path's anchors as authored: a rounded corner snaps at its own anchor, and a lone move-to's point is a target.
  
  <!-- entry: fix -->
- b80dc7e: A tangent or perpendicular snap target exactly one radius from the line's origin is offered rather than dropped.
  
  <!-- entry: fix -->
- fbd6490: `findPathSnaps` picks a stroke's nearest point by the query's scaled distance, so a stroke inside the radius is found under unequal scales.
  
  <!-- entry: fix -->
- 19d9dc3: `pathToD` writes an `M` at the origin of a path whose commands start without one, so its SVG data draws and reads back.
  
  <!-- entry: fix -->
- bf54bff: `pathTrim` and `pathMerge` return no piece for a topmost shape that encloses nothing, such as a rectangle of zero width.
  
  <!-- entry: fix -->
- 925e9ec: `constrainPathsEdit` numbers each anchor of a returned link by the place in its `paths` the link named it through, where a link lists the same path more than once.
  
  <!-- entry: fix -->
- 4103d3b: `constrainPathsEdit` answers a null constraint for a link whose `paths` names an item that is not there, rather than throwing.
  
  <!-- entry: fix -->
- 7765377: A pin warp meshes a shape's fill with Delaunay triangles throughout. Thin slivers no longer survive along a long narrow shape, so its bends come out smoother.
  
  <!-- entry: fix visual -->
- e4e101c: A pin warp meshes a shape's interior with near-equilateral triangles. Pin-warped shapes redraw slightly differently.
  
  <!-- entry: fix visual -->
- fec3874: `regularPolygonPath` and `starPath` throw a `RangeError` on a count out of range. `sides` must be a whole number of at least 3 and `points` of at least 2; an infinite count used to hang the page.
  
  <!-- entry: fix behavior -->
- 504790e: `polylineAtCurve` places a curved segment onto a flattening moved off its run with the curve's controls moved too, so the point and its length along the flattening follow the moved curve.
  
  <!-- entry: fix -->
- 7ff4a16: `polylineAtCurve` places a position on the curved closing edge of a run that flattens to one point at that curve's point, rather than at the run's start.
  
  <!-- entry: fix -->
- 6a15034: `extractPolylines` keeps every authored point and the closing anchor of a contour closed by more than one `Z` in a row.
  
  <!-- entry: fix -->
- 4117acf: `portControls` places a ported control point at its share of the chord when the ends are under 1e-145 apart or past the double range apart.
  
  <!-- entry: fix -->
- 6f16a8e: `portCurvePoints` throws a `RangeError` for a sample count that is not a non-negative integer, rather than hanging on an infinite one.
  
  <!-- entry: fix behavior -->
- 66f9cf3: Quadrant snap targets on an outline crossing its centerline many times are found in time that grows with the crossings, not their square.
  
  <!-- entry: fix perf -->
- 66f9cf3: A closed outline under a millionth of a unit wide keeps a quadrant snap target on each side.
  
  <!-- entry: fix -->
- 39e4911: An object whose only key JSON writes is `__raw` reads back as itself after `tagTypedArrays` or `typedArrayReplacer`.
  
  <!-- entry: fix data -->
- 2219e4c: `intersectRayAabb` and a BVH's `raycast` miss a box when the ray has an infinite origin, or an infinite direction from outside the box.
  
  <!-- entry: fix -->
- 963f80a: `nearestPointsRayLine` finds the true closest pair for a line within a few microradians of the ray, treating it as parallel only to the `SINGULAR_RATIO` the other ray tests use.
  
  <!-- entry: fix -->
- 4e54d9f: `intersectRayPlane` answers `null` for a ray or offset that would place the hit at `NaN` or infinity, as `intersectRayAabb` does, rather than returning that `t`.
  
  <!-- entry: fix -->
- a463da7: `reachToMeet` reads a `maxDistance` of `Infinity` as no limit, as when it is unset, where in tangent and eased modes it met nothing.
  
  <!-- entry: fix -->
- 63de226: `resamplePath` places at most 10,000 anchors, so a `spacing` near 0 or a huge `count` returns instead of hanging.
  
  <!-- entry: fix -->
- d602000: Booleans, trims, and cuts leave a corner expanded where the result doubles back along its cut, rather than folding it into a corner that draws a shorter outline.
  
  <!-- entry: fix visual -->
- d602000: Booleans, trims, and cuts fold a corner back only where it draws the same cut again all along it, not only at its ends.
  
  <!-- entry: fix visual -->
- 37a38cf: `restoreCorners` keeps a corner spec stored on a closed contour's closing anchor. That is where the corner at the contour's start is read from when the path closes with a line.
  
  <!-- entry: fix -->
- caeb61c: Booleans, trims, and cuts keep a square corner editable where the result merges its cut's ends into the edges beside it.
  
  <!-- entry: fix -->
- 5df1c40: Reversing a closed contour that ends with a straight line back to its start keeps the start's corner shape, rather than taking the one stored on that line's end.
  
  <!-- entry: fix visual -->
- 786cd8f: `roughenPath` roughens every contour independently, where a contour past 65,536 points repeated the next contour's offsets. A path of more than one contour roughens differently for the same seed.
  
  <!-- entry: fix visual -->
- c2ec8fd: `roundRectPath` writes no zero-length edge where the radius is half a side, so a stroked pill or circle marker joins cleanly at its ends.
  
  <!-- entry: fix -->
- 733c24a: `runSegments` answers 0 for a run index that names no run, such as a fractional, negative, or out-of-range one, rather than throwing.
  
  <!-- entry: fix -->
- 63622eb: `segmentAt` hits a segment near its end whenever the press itself is farther than the tolerance from the segment's anchors, rather than refusing it because the nearest point on the segment is close to one.
  
  <!-- entry: fix -->
- e9af366: `segmentCrossings`, and so `pathCrossings` and cutting at crossings, find where a straight curve touches or runs along a line or another straight curve, as they do for two lines.
  
  <!-- entry: fix -->
- daa6512: `segmentCrossings` reports a touch where a zero-length line lies on the other line.
  
  <!-- entry: fix -->
- 25af366: Snapping to a curve's extremes lists a cusp, or a tangent that only touches level, once rather than two or three times.
  
  <!-- entry: fix -->
- 541416e: The midpoint snap of a curved segment of zero length sits at its parameter's middle, as a zero-length line's does, rather than at its start.
  
  <!-- entry: fix -->
- dc5b60e: `regularPolygonPath` and `starPath` throw a `RangeError` for more than 1,000,000 sides or points, rather than hanging.
  
  <!-- entry: fix behavior -->
- a313f54: A `shiftTrack`'s open `nearest` past an end measures its distance to the track itself, as other track shapes do.
  
  <!-- entry: fix -->
- 61145eb: Roughen, zigzag, pucker and bloat, and corner shapes read a direction along a straight segment however short, as they do along a curve.
  
  <!-- entry: fix -->
- 9d874bd: `shrinkAnchorSelection` keeps the anchor of a selected one-anchor closed loop, which has no edge to erode, rather than clearing it.
  
  <!-- entry: fix -->
- d30e065: `simplifyAnchorsAt` and `simplifyPath` leave a closed subpath of one anchor, or of anchors all on one point, as it was, instead of emptying it.
  
  <!-- entry: fix -->
- a77fd24: `simplifyPath` keeps a subpath of one anchor, such as a bare moveto, where it dropped it.
  
  <!-- entry: fix -->
- cb66fe9: `resolveSnap` ranks target-tier codimension ahead of total codimension, so a fallback pinning more axes no longer displaces a target.
  
  <!-- entry: fix -->
- e516fc9: A target out of reach no longer shows its mark when a fallback carries `resolveSnap`'s result onto its locus.
  
  <!-- entry: fix -->
- 391c11a: `resolveSnap` takes hundreds of thousands of in-reach candidates for one probe without throwing a `RangeError`.
  
  <!-- entry: fix -->
- 391c11a: `resolveSnap` keeps `poolSize` ordinary candidates per probe beside the required ones, which no longer take their places.
  
  <!-- entry: fix -->
- 56f739d: `resolveSnap` meets a required candidate together with an ordinary one on it, rather than falling back to the required one alone.
  
  <!-- entry: fix -->
- 2794d43: `resolveSnap` counts a required candidate the input subspace already lies on as a member of the result.
  
  <!-- entry: fix -->
- f6c97c9: `resolveSnap` leaves a candidate with a non-finite locus out of `satisfied`, so its mark no longer shows.
  
  <!-- entry: fix -->
- 54d4d2c: `resolveSnap` measures a bounded candidate's span tolerance in world units, so a long direction no longer lets a snap pass the segment's end.
  
  <!-- entry: fix -->
- 0b941b2: `snipPathByPolyline` and the knife keep a crossing at a bend in the cut when the path crosses the cut again very close past it.
  
  <!-- entry: fix -->
- 753effe: `snipPathByPolyline` splits an open stroke where the cut crosses it in the middle of a segment that passes back through the stroke's start or end point.
  
  <!-- entry: fix -->
- 753effe: `snipPathByPolyline` splits a stroke once at a point the cut crosses more than once, rather than returning overlapping copies of the opened contour.
  
  <!-- entry: fix -->
- 008fc88: `snipPathAt` keeps the path's `openFill` when the snip leaves nothing, so a contour drawn on into the empty result fills as the path said.
  
  <!-- entry: fix -->
- dcc91d2: `snipPathAt` keeps the subpaths it does not touch at the coordinates the path stored.
  
  A compound path spanning a wide range no longer has its other lines rounded together.
  
  <!-- entry: fix -->
- 3adb100: `snipPathByPolyline` and the knife no longer cut a path that a cut only touches where it doubles back on itself.
  
  <!-- entry: fix -->
- e8ae8fa: `snipPathByPolyline` and the knife cut a path at each of its visits to a bend in the cut, where a path passing through the bend twice was cut only once.
  
  <!-- entry: fix -->
- c7d012f: `solveConstraints` no longer reports a group of constraints as failing when solving the group again on its own ends further from holding than the first solve did.
  
  <!-- entry: fix -->
- 94f83ea: `solveConstraints` moves `held`, `heldHandles`, and `still` points only in a group of constraints that cannot hold without moving them, leaving them in place in groups that share no anchor with it.
  
  <!-- entry: fix -->
- 2ef66a2: `solveConstraints` slides an `onPath` anchor away from an end of its segment where that end has no handle, so one that starts there can still meet another constraint further along.
  
  <!-- entry: fix -->
- 6332b27: `solveConstraints` opens a segment that starts with no length to a `length` or `equalLength` constraint even when a `vertical` or `horizontal` constraint holds its direction.
  
  <!-- entry: fix -->
- 104c24c: `solveConstraints` reports a skipped `fixed` constraint as unsatisfied when the solve moves its anchor and no `reference` was given.
  
  <!-- entry: fix -->
- 4db8edd: `solveConstraints` returns at once, without building its normal equations, when every constraint already holds, so many satisfied constraints sharing one anchor no longer cost memory that grows as the square of their count.
  
  <!-- entry: perf -->
- 76b3a72: `solveConstraints` and `conflictingConstraints` satisfy a `horizontal` or `vertical` constraint on an edge lying exactly along the other axis, and a `perpendicular` one on exactly parallel edges, by turning the edge at its length rather than reporting a conflict.
  
  <!-- entry: fix -->
- eb775f3: Deleting an anchor that split a cubic restores a handle that sat on its anchor.
  
  The original cubic comes back, rather than one with a short handle there.
  
  <!-- entry: fix -->
- 33c9250: A closed spiro curve of two points solves its segment from the second point back to the first, as a closed curve of more points does.
  
  <!-- entry: fix visual -->
- 99707ce: `spiroContoursOf` reads back a closed spiro contour whose ends differ by less than float32 holds.
  
  <!-- entry: fix -->
- 53c7ecf: `spiroContoursOf` reads an empty spiro path back as no contours, as `spiroToPath([])` wrote it, rather than null.
  
  <!-- entry: fix -->
- 40166c6: A closed two-point spiro contour from `spiroToPath` reads back closed in `spiroContoursOf`, so a third point keeps it closed.
  
  <!-- entry: fix -->
- 78f7748: `splitSubpaths` and `placeSubpaths` return only real subpaths.
  
  An empty path splits into none, and a `Z` before any drawing is no longer a subpath of its own.
  
  <!-- entry: fix -->
- 210db8e: `trianglesToPath`, and with it `strokeToPath` and `offsetPath`, outlines a long stroked path several times faster, with the same result.
  
  <!-- entry: perf -->
- 1e86629: `subEulerSegment` gives a piece exactly its share of the spiral's length and the spiral's tangent at each end.
  
  <!-- entry: fix -->
- 1138cd0: `nearestPointOnLine` and `nearestPointsRayLine` project correctly onto a direction whose components are all subnormal.
  
  <!-- entry: fix -->
- 8d4393f: `tagTypedArrays` calls `toJSON` once, before tagging, as `JSON.stringify` does: a `toJSON` returning its own object no longer overflows the stack.
  
  A typed array with a `toJSON` of its own, a Node `Buffer` say, now saves the same way through `tagTypedArrays` as through `typedArrayReplacer`.
  
  <!-- entry: fix data -->
- eae1ab6: `tessellate` keeps a thin shape far from the origin filled when other outlines of the same path touch, where it used to drop it.
  
  <!-- entry: fix visual -->
- 715a221: `tessellate` colors a point where outlines cross or touch from the edge the outline runs along there, so a gradient along each edge stays its own on both sides of a crossing.
  
  <!-- entry: fix visual -->
- 8cf3980: `tessellate` resolves outlines that cross a hair from one edge's end, rather than missing the crossing and falling back to the stencil or a wrong fill.
  
  <!-- entry: fix visual -->
- 2fb28c4: `tessellate` keeps the stencil for an even-odd fill whose outlines touch along many shared stretches, rather than spending past `MAX_EVENODD_RESOLVE_WORK` to resolve it.
  
  <!-- entry: fix perf -->
- 8d21ba8: `tessellate` leaves a subpath made of one bare move out of a nonzero fill, so its anchor's color no longer shows inside the shape.
  
  <!-- entry: fix visual -->
- cbfa354: `tessellate` fills a path of many separate contours stacked in one column in time that grows with the contour count, where it grew with its square: 20,000 stacked rectangles take a tenth of a second.
  
  <!-- entry: fix perf -->
- 38ce06e: `tessellate` fills a nonzero path whose edges cross many times at one point far faster: 200 diameters through a common center take under a second, where they took 13.
  
  <!-- entry: fix perf -->
- 65b4f74: A `trackRun` given `from` above `to` reads left to right, as the same stretch given low to high does.
  
  <!-- entry: fix visual -->
- d12d728: `trackShapeD` given an end past 0 or 1 draws an arc or an ellipse over the stretch it clamps to, rather than the long way round.
  
  <!-- entry: fix visual -->
- 7fc071c: `trackShapeD` lifts the pen between a path track's subpaths when drawing part of it or drawing it backward.
  
  <!-- entry: fix visual -->
- e71c820: An empty or sliver `trackSlice` of an arc or an ellipse stays on the curve, not at its center or around the whole curve.
  
  <!-- entry: fix visual -->
- e71c820: A `trackSlice` of a path, a shifted track or a run answers an open `nearest` past its ends, as its open `at` already ran on past them.
  
  <!-- entry: fix -->
- 78b7bc7: Cutting a subpath open at a point another subpath shares carries the cut subpath's own per-anchor values to both cut ends, not the other subpath's.
  
  <!-- entry: fix -->
- 2fb5067: An anchor edit on a closed curve keeps the value a per-anchor array holds for its closing curve's endpoint, rather than giving it the value of the first anchor it lands on.
  
  <!-- entry: fix -->
- cbec47a: `editAnchorSetTracked` reports the start a path's leading drawing command implies as a made point, so per-point values and path constraints no longer copy the endpoint that command draws to onto it.
  
  <!-- entry: fix -->
- 365c2b0: `transformAabb` answers an infinite box when a projective matrix puts part of the box behind the eye, rather than a finite box missing most of the image.
  
  <!-- entry: fix -->
- 3fa1856: A trimmed stroke keeps the corner and cap direction of an uncut end's chord shorter than float noise, as the untrimmed one does.
  
  <!-- entry: fix visual -->
- 9d99f84: `trimPolyline` keeps a short span just past a vertex on a polyline far from the origin, rather than snapping the cut onto the vertex and dropping the span.
  
  <!-- entry: fix visual -->
- acd8114: `trimPolyline` trims a run of any length in proportion, keeping what is left of a run shorter than a billionth of a unit rather than dropping it.
  
  <!-- entry: fix -->
- cb1d041: A curved Tug dragged past a full turn brings the end back around.
  
  `lengthToward` in curvature mode answers a length within the arc's one full turn.
  
  <!-- entry: fix -->
- 2d1822f: A tween's first and last steps leave out a contour only the other shape has.
  
  Those steps are exactly the two shapes, rather than carrying a collapsed contour at a point.
  
  <!-- entry: fix -->
- 1f7336d: A tween from an open contour to a closed one grows its seam shut smoothly.
  
  Every step between the two shapes is open, so the closed shape's own closing segment closes the seam rather than a stroke appearing halfway.
  
  <!-- entry: fix visual -->
- f64200b: `tweenPaths` matches a contour of a few segments to one of hundreds of thousands quickly, without a `RangeError`.
  
  <!-- entry: fix perf -->
- a26a66b: `zigzagPath` counts a repeated anchor as a point of its own.
  
  Each copy goes to alternate sides, so the points after it keep alternating as the anchors run.
  
  <!-- entry: fix visual -->

## 2.0.0

### Major Changes

- 29d293c: The Envelope mesh tool is now Cloth warp, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `useEnvelopeTool`, `UseEnvelopeToolOptions` | `useClothWarpTool`, `UseClothWarpToolOptions` |
  | `DEFAULT_ENVELOPE_SIZE` | `DEFAULT_CLOTH_SIZE` |
  | tool id and `WarpKind` `'envelope'` | `'cloth'` |
  | actions `envelope.drag`, `envelope.grab` | `cloth.drag`, `cloth.grab` |
  | icon `path-tools:envelope` | `path-tools:clothWarp` |
  | `EnvelopeWarp`, `EnvelopeMapping` (`@weasel-js/geom/warp`) | `ClothWarp`, `ClothMapping` |
  | `envelopeOver`, `resizeEnvelope` | `clothOver`, `resizeCloth` |
  | a held warp's `kind: 'envelope'` | `kind: 'cloth'` |
  
  The tool keeps its Shift+F key. A document saved with an envelope warp held on a path needs that warp's `data.warp.warp.kind` rewritten to `'cloth'`.
  
  ```ts
  // before
  const envelope = useEnvelopeTool({ rows: 4 });
  <SceneCanvas tools={{ envelope }} tune={{ 'envelope.drag': { params: { cols: 4 } } }} />
  // after
  const cloth = useClothWarpTool({ rows: 4 });
  <SceneCanvas tools={{ cloth }} tune={{ 'cloth.drag': { params: { cols: 4 } } }} />
  ```
  
  <!-- entry: rank=5 breaking api data -->
- c3da788: Point-containment tests are named `xContainsPoint`, as `pathContainsPoint` is.
  
  geom's `pointInPolygon` is `polygonContainsPoint`, core's `pointInRotatedRect` is `rotatedRectContainsPoint`, and text's `pointInTextPose` is `textPoseContainsPoint`. Arguments are unchanged.
  
  ```ts
  // before
  if (pointInPolygon(coords, x, y)) …
  // after
  if (polygonContainsPoint(coords, x, y)) …
  ```
  
  <!-- entry: breaking api -->
- ece64a6: `cubicContoursToPath` takes the path whose fill settings the result copies, instead of a fill rule.
  
  The result keeps that path's `fillRule` and `openFill`, and is measured from an origin picked for its own points.
  
  ```ts
  // before
  cubicContoursToPath(contours, path.kind === 'polygon' ? path.fillRule : 'nonzero');
  // after
  cubicContoursToPath(contours, path);
  ```
  
  <!-- entry: breaking -->
- fcc5602: `sampleByInterpolation` and `InterpolationMode` moved from `@weasel-js/ui` to `@weasel-js/geom`, beside the samplers they pick from.
  
  `sampleCatmullRom` and `sampleMonotone` are new exports. ui's `CurveSamplePoint` is gone: the samplers take and return geom's `Point`.
  
  ```ts
  // before
  import { sampleByInterpolation, type CurveSamplePoint } from '@weasel-js/ui';
  // after
  import { sampleByInterpolation, type Point } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- 0046729: Soft selection is now Drape, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `createSoftSelectionPreset`, preset id `'softSelection'` | `createDrapePreset`, `'drape'` |
  | `createSoftSelectionExtension`, extension id `'softSelection'`, `SoftSelectionOptions` | `createDrapeExtension`, `'drape'`, `DrapeOptions` |
  | `softSelectionWeights`, `softSelectionBand`, `softFalloff`, `SoftFalloff` (`@weasel-js/geom`) | `drapeWeights`, `drapeBand`, `drapeFalloff`, `DrapeFalloff` |
  
  ```ts
  // before
  <SceneCanvas features={['paths', createSoftSelectionPreset(() => ({ radiusPx: 80 }))]} />
  // after
  <SceneCanvas features={['paths', createDrapePreset(() => ({ radiusPx: 80 }))]} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- fcc5602: `easingLabel`, `easingBezier`, `sampleEasing` and `EASING_NAMES` moved from `@weasel-js/ui` to `@weasel-js/geom`, beside `EasingSpec`.
  
  ```ts
  // before
  import { easingLabel, sampleEasing } from '@weasel-js/ui';
  // after
  import { easingLabel, sampleEasing } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- 644baad: Harmonize curvature is now Fairing, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `harmonizePreset`, preset id `'harmonize'` | `pathTools.fairing`, `'fairing'` |
  | action `harmonizeAnchors`, `harmonizeAnchorsAction` | `fairAnchors`, `fairAnchorsAction` |
  | `harmonizeAnchors` (`@weasel-js/geom`) | `fairAnchors` |
  | icon `core:harmonize` | `core:fairing` |
  
  ```ts
  // before
  <SceneCanvas features={['paths', harmonizePreset]} tune={{ harmonizeAnchors: { bindings: [{ kind: 'key', key: 'h' }] } }} />
  // after
  <SceneCanvas features={['paths', pathTools.fairing]} tune={{ fairAnchors: { bindings: [{ kind: 'key', key: 'h' }] } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- 5d79d0e: `@weasel-js/geom/3d` names its point helpers the way the root barrel does: `lerpPoint`, `cubicPointAt` and `pointAtLength`, and it gains `distance2`.
  
  `lerp` read as the root barrel's scalar `lerp`, and the `3` on `pointAtLength3` repeated what the subpath already says.
  
  ```ts
  // before
  import { cubicAt, lerp, pointAtLength3 } from '@weasel-js/geom/3d';
  // after
  import { cubicPointAt, lerpPoint, pointAtLength } from '@weasel-js/geom/3d';
  ```
  
  <!-- entry: breaking api -->
- 43e65cf: `aabbOfPoints([])` returns `null`, as `boundsOfCoords` and `unionRects` do for nothing to bound, not an inverted box at ±Infinity.
  
  ```ts
  // before
  const box = aabbOfPoints(points); // min +Infinity, max -Infinity when empty
  // after
  const box = aabbOfPoints(points); // null when empty
  if (box) …
  ```
  
  <!-- entry: breaking -->
- f889447: `unionBoundsPath` is renamed `boundsOfPaths`, the plural of `boundsOfPath`.
  
  ```ts
  // before
  const box = unionBoundsPath([a, b]);
  // after
  const box = boundsOfPaths([a, b]);
  ```
  
  <!-- entry: breaking api -->
- ced5841: geom's nearest-point results name their distance `distance`, not `dist`.
  
  This covers `CurveNearest`, `TrackNearest` and `PathNearestStation`.
  
  ```ts
  // before
  const { t, dist } = nearestOnLine(px, py, ax, ay, bx, by);
  // after
  const { t, distance } = nearestOnLine(px, py, ax, ay, bx, by);
  ```
  
  <!-- entry: breaking api -->
- 4949266: The `easeIn`, `easeOut` and `easeInOut` aliases are removed from geom and core; use `easeInQuad`, `easeOutQuad` and `easeInOutQuad`.
  
  ```ts
  // before
  import { easeOut } from '@weasel-js/geom';
  // after
  import { easeOutQuad } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking -->
- f54c013: `scalePathToBounds` is renamed `fitPathToRect`: it scales and translates a path so its bounds land on the target rect.
  
  ```ts
  // before
  const fitted = scalePathToBounds(path, target);
  // after
  const fitted = fitPathToRect(path, target);
  ```
  
  <!-- entry: breaking api -->
- 2acda2a: The path hit tests, `pathToMultiPolygon` and `pathFaceArrangement` call their flattening tolerance `flattenTolerance`.
  
  That is its name in `tessellate`, `measurePath` and the stroke options.
  
  `tolerance` stays the name for how far a fitted result may stray (`resamplePath`, `warpPath`, `simplifyPath`).
  
  ```ts
  // before
  pathContainsPoint(path, x, y, { tolerance: 0.1 });
  strokeHitTest(path, x, y, r, { tolerance: 0.1 });
  pathToMultiPolygon(path, { tolerance: 0.1 });
  // after
  pathContainsPoint(path, x, y, { flattenTolerance: 0.1 });
  strokeHitTest(path, x, y, r, { flattenTolerance: 0.1 });
  pathToMultiPolygon(path, { flattenTolerance: 0.1 });
  ```
  
  <!-- entry: breaking -->
- 4f2ce5c: `intersectRayAabb` takes an `Aabb`, the way `transformAabb` and `aabbAround` already do.
  
  ```ts
  // before
  intersectRayAabb(ray, box.min, box.max);
  // after
  intersectRayAabb(ray, box);
  ```
  
  <!-- entry: breaking -->
- 27f0928: `mat3.apply` is renamed `mat3.transformPoint`, matching the affine `transformPoint` it mirrors.
  
  ```ts
  // before
  const [x, y] = mat3.apply(m, px, py);
  // after
  const [x, y] = mat3.transformPoint(m, px, py);
  ```
  
  <!-- entry: breaking api -->
- 0157b15: `@weasel-js/geom/nd` names its point helpers as the root barrel and `./3d` do: `lerpPoint` and `cubicPointAt`, not `lerp` and `cubicAt`.
  
  ```ts
  // before
  import { cubicAt, lerp } from '@weasel-js/geom/nd';
  // after
  import { cubicPointAt, lerpPoint } from '@weasel-js/geom/nd';
  ```
  
  <!-- entry: breaking -->
- 4f35254: geom's `closest…` functions are `nearest…`, the word the rest of the kit uses for the same idea.
  
  `closestPointOnSegment`, `closestOpenEnds`, `closestOnFlat` and `closestBetweenFlats` are `nearestPointOnSegment`, `nearestOpenEnds`, `nearestOnFlat` and `nearestBetweenFlats`; `@weasel-js/geom/3d`'s `closestPointOnLine`, `closestPointOnSegment` and `closestPointsRayLine` are `nearestPointOnLine`, `nearestPointOnSegment` and `nearestPointsRayLine`.
  
  ```ts
  // before
  const p = closestPointOnSegment(point, a, b);
  // after
  const p = nearestPointOnSegment(point, a, b);
  ```
  
  <!-- entry: breaking api -->
- 0118cd0: `nearestOnLine` is renamed `nearestOnSegment`, since it clamps to the segment's ends.
  
  `closestPointOnLine` in `@weasel-js/geom/3d` is the one that reads an infinite line.
  
  ```ts
  // before
  const hit = nearestOnLine(px, py, x0, y0, x1, y1);
  // after
  const hit = nearestOnSegment(px, py, x0, y0, x1, y1);
  ```
  
  <!-- entry: breaking api -->
- 11c9e5f: `PointInPathOptions` is renamed `PathHitTestOptions`: it is the options type of every path-versus-region test, not only the point test.
  
  ```ts
  // before
  const opts: PointInPathOptions = { flattenTolerance: 0.25 };
  // after
  const opts: PathHitTestOptions = { flattenTolerance: 0.25 };
  ```
  
  <!-- entry: breaking api -->
- 241446a: `pathInPoseFrame` is renamed `pathInPoseBox`: it rebases a path onto the pose box and applies no frame, which `pathThroughPoseFrame` does.
  
  ```ts
  // before
  const local = pathInPoseFrame(path, pose);
  // after
  const local = pathInPoseBox(path, pose);
  ```
  
  <!-- entry: breaking api -->
- e0a11e4: `pointInPath` is removed; `pathContainsPoint`, which it was a second name for, answers the same question.
  
  ```ts
  // before
  const inside = pointInPath(path, x, y);
  // after
  const inside = pathContainsPoint(path, x, y);
  ```
  
  <!-- entry: breaking api -->
- a7fd87a: `pointSegmentDist` and `pointSegmentDist2` are renamed `pointSegmentDistance` and `pointSegmentDistance2`.
  
  Both the main entry and `@weasel-js/geom/nd` carry the new names, matching `distance` and `distance2`.
  
  ```ts
  // before
  const d = pointSegmentDist(px, py, ax, ay, bx, by);
  // after
  const d = pointSegmentDistance(px, py, ax, ay, bx, by);
  ```
  
  <!-- entry: breaking api -->
- c4d419b: geom's `boxToBox` is renamed `rectToRect`, since it maps an x/y/width/height rect and geom's `Box` is a min/max tuple.
  
  ```ts
  // before
  const m = boxToBox(sx, sy, sw, sh, dx, dy, dw, dh);
  // after
  const m = rectToRect(sx, sy, sw, sh, dx, dy, dw, dh);
  ```
  
  <!-- entry: breaking api -->
- da7dd2e: `rotatePathAround` is renamed `rotatePathAbout`, the pivot word the rest of the kit uses (`rotateAboutPoint`).
  
  ```ts
  // before
  const turned = rotatePathAround(path, cx, cy, rad);
  // after
  const turned = rotatePathAbout(path, cx, cy, rad);
  ```
  
  <!-- entry: breaking api -->
- 8cbcaf4: `runStationAt` is renamed `runPlaceAt`, since it returns a `TrackPlace`, like its neighbor `runPlaces`.
  
  ```ts
  // before
  const place = runStationAt(run, distance);
  // after
  const place = runPlaceAt(run, distance);
  ```
  
  <!-- entry: breaking api -->
- 02900a7: `intersectSegments` is renamed `segmentCrossings`: it returns the crossings of two segments, as its twin `pathCrossings` does for two paths.
  
  ```ts
  // before
  const hits = intersectSegments(a, b);
  // after
  const hits = segmentCrossings(a, b);
  ```
  
  <!-- entry: breaking api -->
- b2ecf6d: `SnapProblem`'s on-the-locus tolerance is named `tolerance`, like every other geom options bag, not `eps`.
  
  ```ts
  // before
  resolveSnap({ ...problem, eps: 1e-4 });
  // after
  resolveSnap({ ...problem, tolerance: 1e-4 });
  ```
  
  <!-- entry: breaking -->
- 8af195e: `splitCubicAtT` is renamed `splitCubicPoints`: it is the point-shaped form of `splitCubicAt`.
  
  ```ts
  // before
  const { left, right } = splitCubicAtT(p0, p1, p2, p3, t);
  // after
  const { left, right } = splitCubicPoints(p0, p1, p2, p3, t);
  ```
  
  <!-- entry: breaking api -->
- 7459739: `transformCoords` takes the matrix first, as `transformPoint` does.
  
  ```ts
  // before
  const out = transformCoords(path.coords, m);
  // after
  const out = transformCoords(m, path.coords);
  ```
  
  <!-- entry: breaking api -->
- 5d43ec9: geom's `applyToPoint` is renamed `transformPoint`, as `@weasel-js/geom/3d` names it, beside `transformCoords` and `transformPath`.
  
  ```ts
  // before
  const [x, y] = applyToPoint(m, px, py);
  // after
  const [x, y] = transformPoint(m, px, py);
  ```
  
  <!-- entry: breaking -->
- 1ad4f25: The Smudge brush is now Knead, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `useSmudgeBrushTool`, `UseSmudgeBrushToolOptions`, `SMUDGE_BRUSH_OPTIONS` | `useKneadTool`, `UseKneadToolOptions`, `KNEAD_TOOL_OPTIONS` |
  | `smudgePreset`, preset id `'smudge'` | `pathTools.knead`, `'knead'` |
  | tool id, action id, and `PathToolId` `'smudgeBrush'` | `'knead'` |
  | `smudgeBrushAction`, `SMUDGE_BRUSH_PARAMS`, `SmudgeBrushParams` | `kneadAction`, `KNEAD_PARAMS`, `KneadParams` |
  | `DEFAULT_SMUDGE_RADIUS_PX`, `DEFAULT_SMUDGE_STRENGTH` | `DEFAULT_KNEAD_RADIUS_PX`, `DEFAULT_KNEAD_STRENGTH` |
  | `smudgePath`, `SmudgePathOptions` (`@weasel-js/geom`, re-exported by core) | `kneadPath`, `KneadPathOptions` |
  | icon `path-tools:smudgeBrush` | `path-tools:knead` |
  
  The tool keeps its U key. Tool options saved under the `smudgeBrush` id start from their defaults under `knead`.
  
  ```ts
  // before
  const smudgeBrush = useSmudgeBrushTool();
  <SceneCanvas features={['draw', smudgePreset]} tools={{ smudgeBrush }} />
  // after
  const knead = useKneadTool();
  <SceneCanvas features={['draw', pathTools.knead]} tools={{ knead }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- 0f60e3d: Puppet warp is now Pin warp, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `usePuppetTool`, `UsePuppetToolOptions` | `usePinWarpTool`, `UsePinWarpToolOptions` |
  | tool id, `PathToolId`, and `WarpKind` `'puppet'` | `'pin'` |
  | actions `puppet.drag`, `puppet.addPin`, `puppet.removePin` | `pin.drag`, `pin.addPin`, `pin.removePin` |
  | icon `path-tools:puppetWarp` | `path-tools:pinWarp` |
  | `PuppetWarp`, `PuppetPin` (`@weasel-js/geom/warp`) | `PinWarp`, `WarpPin` |
  | `puppetMap`, `puppetSolve`, `puppetMesh`, `PuppetMesh`, `PuppetMeshOptions` | `pinWarpMap`, `pinWarpSolve`, `pinWarpMesh`, `PinWarpMesh`, `PinWarpMeshOptions` |
  | a held warp's `kind: 'puppet'` | `kind: 'pin'` |
  
  The tool keeps its B key. A document saved with a puppet warp held on a path needs that warp's `data.warp.warp.kind` rewritten to `'pin'`.
  
  ```ts
  // before
  const puppet = usePuppetTool({ tolerance: 1 });
  <SceneCanvas tools={{ puppet }} tune={{ 'puppet.addPin': { params: { tolerance: 1 } } }} />
  // after
  const pin = usePinWarpTool({ tolerance: 1 });
  <SceneCanvas tools={{ pin }} tune={{ 'pin.addPin': { params: { tolerance: 1 } } }} />
  ```
  
  <!-- entry: rank=5 breaking api data -->
- 0f60e3d: Perspective and free distort is now Plane warp, and every name it carried changes with it; this is breaking, with no aliases. Its two modes are still `free` and `perspective`.
  
  | Before | After |
  |---|---|
  | `useDistortTool`, `UseDistortToolOptions` | `usePlaneWarpTool`, `UsePlaneWarpToolOptions` |
  | tool id, `PathToolId`, and `WarpKind` `'distort'` | `'plane'` |
  | action `distort.drag`, its layer's hit kind `layer:warp-distort` | `plane.drag`, `layer:warp-plane` |
  | warp settings fields `distorts` and `distort.mode` | `planes` and `plane.mode` |
  | icon `path-tools:distort` | `path-tools:planeWarp` |
  | `DistortWarp`, `DistortMode`, `distortOver` (`@weasel-js/geom/warp`) | `PlaneWarp`, `PlaneMode`, `planeOver` |
  | a held warp's `kind: 'distort'` | `kind: 'plane'` |
  
  The tool keeps its F key. A document saved with a distort held on a path needs that warp's `data.warp.warp.kind` rewritten to `'plane'`.
  
  ```ts
  // before
  const distort = useDistortTool({ mode: 'perspective' });
  <SceneCanvas tools={{ distort }} tune={{ 'distort.drag': { params: { mode: 'perspective' } } }} />
  // after
  const plane = usePlaneWarpTool({ mode: 'perspective' });
  <SceneCanvas tools={{ plane }} tune={{ 'plane.drag': { params: { mode: 'perspective' } } }} />
  ```
  
  <!-- entry: rank=5 breaking api data -->
- e49aa18: Balance handles is now Poise, and every name it carried changes with it; this is breaking, with no aliases. Equalize handles keeps its name.
  
  | Before | After |
  |---|---|
  | `balancePreset`, `createBalancePreset`, preset id `'balance'` | `pathTools.poise`, `createPoisePreset`, `'poise'` |
  | action `balanceHandles`, its binding `balanceHandles.drag`, `balanceHandlesAction` | `poiseHandles`, `poiseHandles.drag`, `poiseHandlesAction` |
  | chrome id `path-edit.balance`, `PATH_BALANCE_CHROME_ID` | `path-edit.poise`, `PATH_POISE_CHROME_ID` |
  | toggle `pathEdit.show.balance`, `showBalanceAction` | `pathEdit.show.poise`, `showPoiseAction` |
  | `createBalanceExtension`, `balanceCommands`, `PathEditBalanceStyle` | `createPoiseExtension`, `poiseCommands`, `PathEditPoiseStyle` |
  | grip hit kind `balance:N`, routing's `isBalanceGrip` | `poise:N`, `isPoiseGrip` |
  | `handleBalances`, `HandleBalance`, `balanceFactorToward` (`@weasel-js/geom`) | `poiseLines`, `PoiseLine`, `poiseFactorToward` |
  | icon `path-tools:balanceHandles` | `path-tools:poise` |
  
  ```ts
  // before
  const balance = createBalancePreset({ color: '#a0f' });
  <SceneCanvas features={['paths', balance]} tune={{ balanceHandles: { bindings: [{ kind: 'key', key: 'b' }] } }} />
  // after
  const poise = createPoisePreset({ color: '#a0f' });
  <SceneCanvas features={['paths', poise]} tune={{ poiseHandles: { bindings: [{ kind: 'key', key: 'b' }] } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- 3f553ff: The Extend to next path tool is now Reach, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `useExtendTool`, `UseExtendToolOptions` | `useReachTool`, `UseReachToolOptions` |
  | `extendPreset`, preset id `'extend'` | `pathTools.reach`, `'reach'` |
  | tool id and `PathToolId` `'extend'` | `'reach'` |
  | action `extendToMeet`, `extendToMeetAction`, `EXTEND_TO_MEET_PARAMS`, `ExtendToMeetParams` | `reachToMeet`, `reachToMeetAction`, `REACH_TO_MEET_PARAMS`, `ReachToMeetParams` |
  | `extendToMeet`, `ExtendToMeetOptions` (`@weasel-js/geom`, re-exported by core) | `reachToMeet`, `ReachToMeetOptions` |
  | icon `path-tools:extend` | `path-tools:reach` |
  
  The tool keeps its Shift+U key.
  
  ```ts
  // before
  const extend = useExtendTool();
  <SceneCanvas features={['draw', extendPreset]} tools={{ extend }} tune={{ extendToMeet: { params: { shape: 'straight' } } }} />
  // after
  const reach = useReachTool();
  <SceneCanvas features={['draw', pathTools.reach]} tools={{ reach }} tune={{ reachToMeet: { params: { shape: 'straight' } } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- 4a4d7c9: `FramedBox`, `WarpBox` and `MeshBox` are `FramedRect`, `WarpRect` and `MeshRect`, since each is an `{ x, y, width, height }`.
  
  geom names that shape `Rect` and keeps `Box` for a min/max pair. `FramedBox` and `WarpBox` are geom's; `MeshBox` is renderer's.
  
  ```ts
  // before
  import type { FramedBox, WarpBox } from '@weasel-js/geom';
  // after
  import type { FramedRect, WarpRect } from '@weasel-js/geom';
  ```
  
  <!-- entry: breaking api -->
- e68cb62: `simplifyPath`'s `cornerAngle` is in radians, as every other angle geom takes; the default is unchanged at 40°.
  
  ```ts
  // before
  simplifyPath(path, 0.5, { cornerAngle: 30 });
  // after
  simplifyPath(path, 0.5, { cornerAngle: 30 * DEG_TO_RAD });
  ```
  
  <!-- entry: breaking api -->
- fb702eb: The Trim segment tool is now Snip, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `useTrimTool`, `UseTrimToolOptions` | `useSnipTool`, `UseSnipToolOptions` |
  | `trimPreset`, preset id `'trim'` | `pathTools.snip`, `'snip'` |
  | tool id and `PathToolId` `'trim'`, bindings `trim.hover`, `trim.leave`, actions `trim.preview`, `trim.unpreview` | `'snip'`, `snip.hover`, `snip.leave`, `snip.preview`, `snip.unpreview` |
  | action `trimPath`, `trimPathAction`, `TRIM_PATH_PARAMS`, `planTrim` | `snipPath`, `snipPathAction`, `SNIP_PATH_PARAMS`, `planSnip` |
  | `trimPathAt`, `TrimPathOptions`, `TrimResult` (`@weasel-js/geom`, re-exported by core) | `snipPathAt`, `SnipPathOptions`, `SnipResult` |
  | icon `path-tools:trim` | `path-tools:snip` |
  
  The tool keeps its Y key. A stroke's `trim`, core's boolean Trim, and `pathTrim` are unrelated and keep their names.
  
  ```ts
  // before
  const trim = useTrimTool();
  <SceneCanvas features={['draw', trimPreset]} tools={{ trim }} />
  // after
  const snip = useSnipTool();
  <SceneCanvas features={['draw', pathTools.snip]} tools={{ snip }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- e841e68: The Lengthen tool is now Tug, and every name it carried changes with it; this is breaking, with no aliases.
  
  | Before | After |
  |---|---|
  | `useLengthenTool` | `useTugTool` |
  | `lengthenPreset`, preset id `'lengthen'` | `pathTools.tug`, `'tug'` |
  | tool id and `PathEditToolId` `'lengthen'`, binding `lengthenPath.drag` | `'tug'`, `tug.drag` |
  | action `lengthenPath`, `lengthenPathAction`, `LENGTHEN_PATH_PARAMS`, `LengthenPathParams` | `tugPath`, `tugPathAction`, `TUG_PATH_PARAMS`, `TugPathParams` |
  | `lengthenPathEnd`, `lengthenOpenEnd`, `LengthenMode` (`@weasel-js/geom`; core re-exports `lengthenOpenEnd`) | `tugPathEnd`, `tugOpenEnd`, `TugMode` |
  | icon `path-tools:lengthen` | `path-tools:tug` |
  
  A saved binding override keyed `lengthenPath.drag` moves to `tug.drag`. The tool still has no key of its own, and the undo label of a drag that shortens the path is still Shorten path.
  
  ```ts
  // before
  <SceneCanvas features={['paths', lengthenPreset]} tools={{ lengthen: useLengthenTool() }} tune={{ lengthenPath: { params: { mode: 'curvature' } } }} />
  // after
  <SceneCanvas features={['paths', pathTools.tug]} tools={{ tug: useTugTool() }} tune={{ tugPath: { params: { mode: 'curvature' } } }} />
  ```
  
  <!-- entry: rank=5 breaking api -->
- a5caeed: The Blend path effect is now Tween, and every name it carried changes with it; this is breaking, with no aliases. Color blending, `blendMode`, and the renderer's blend state are unrelated and keep their names.
  
  | Before | After |
  |---|---|
  | path effect `kind: 'blend'`, `BlendEffect` (core) | `kind: 'tween'`, `TweenEffect` |
  | action `blend`, `blendAction` | `tween`, `tweenAction` |
  | actions `setBlendSpine`, `releaseBlendSpine`, `setBlendSpineAction`, `releaseBlendSpineAction` | `setTweenSpine`, `releaseTweenSpine`, `setTweenSpineAction`, `releaseTweenSpineAction` |
  | the path-effect settings form's `blends` count | `tweens` |
  | `blendPaths`, `prepareBlend`, `BlendPathsOptions`, `PathBlend` (`@weasel-js/geom`, re-exported by core) | `tweenPaths`, `prepareTween`, `TweenPathsOptions`, `PathTween` |
  | icons `path-tools:blend`, `path-tools:setBlendSpine`, `path-tools:releaseBlendSpine` | `path-tools:tween`, `path-tools:setTweenSpine`, `path-tools:releaseTweenSpine` |
  
  The action keeps its key. A document saved with a live blend needs that node's `data.pathEffect.kind` rewritten to `'tween'`.
  
  ```ts
  // before
  pathEffectNode({ kind: 'blend', steps: 3 }, [a, b], 'main', PATH_EFFECT_DERIVATIONS);
  // after
  pathEffectNode({ kind: 'tween', steps: 3 }, [a, b], 'main', PATH_EFFECT_DERIVATIONS);
  ```
  
  <!-- entry: rank=5 breaking api data -->

### Minor Changes

- 9249b26: A `Bvh` answers a box holding every item it holds, with `bounds(out)`.
  
  It is false, writing nothing, while the tree is empty, and can be looser than the items' union after updates.
  
  <!-- entry: api -->
- 6a9cd12: `@weasel-js/geom/3d` builds a 3D path's length table with `lengthTable3(points, closed)`, and adds `quatFromBasis` and `quatSlerp`.
  
  `quatFromBasis(x, y, z)` is the rotation taking the local axes to an orthonormal, right-handed basis; `quatSlerp(a, b, t)` interpolates along the shorter arc. The `LengthTable` type is exported from the subpath too.
  
  <!-- entry: api new -->
- 3588b89: `growRect(r, by)` returns a rect grown by `by` on every side about the same center, or shrunk for a negative `by`.
  
  <!-- entry: api -->
- 4e54b4e: `invertible` and `SINGULAR_RATIO`, the conditioning rule both `invert`s refuse a matrix by, are exported.
  
  <!-- entry: api -->
- a3f0833: `@weasel-js/geom/nd` exports `dot`, the dot product of two number arrays of one dimension.
  
  <!-- entry: api -->
- 70213a5: `niceStep` rounds a number to 1, 2 or 5 times a power of ten, up, down or to the nearest.
  
  ```ts
  import { niceStep } from '@weasel-js/geom';
  
  niceStep(47.6); // 50: up by default, never under
  niceStep(0.8, 'down'); // 0.5: never over, as a scale bar that has to fit
  niceStep(3.1, 'nearest'); // 2: the closer by ratio, as an axis asking for about five ticks
  ```
  
  <!-- entry: api -->
- 4f9848f: `numberName` and `namedNumber` convert between a number JSON cannot hold and the name a tagged typed array writes it under.
  
  Those numbers are `NaN`, `Infinity`, `-Infinity` and `-0`.
  
  ```ts
  numberName(-Infinity); // '-Infinity'
  numberName(3);         // undefined
  namedNumber('-0');     // -0
  ```
  
  <!-- entry: api -->
- d455bd2: `PathCrossingsOptions` names the options bag `pathCrossings` takes, so a caller can type one it builds ahead.
  
  <!-- entry: api -->
- e280844: `PointOrigin` gains `made`, which `editAnchorSetTracked` sets on the points of an anchor the edit made.
  
  <!-- entry: api -->
- 2d649c0: `samePolygon(a, b)` answers whether two polygon paths are the same shape: commands, stored coords, origin, fill rules, and corners.
  
  <!-- entry: api -->
- de8f61d: `pathMotion` moves a pose along a path measured from an `origin` where the path is, read from the new `LengthTable.origin`.
  
  `pathLengthTable(path)` carries the path's `origin`; a point read off the table plus it is in the path's own space.
  
  <!-- entry: api fix -->
- 4f2d1e0: `PathBuilder.fromPath` keeps the seed path's `openFill` and corner shapes, and the new `setOpenFill(rule)` sets a built path's `openFill`.
  
  <!-- entry: api fix -->
- ece64a6: New `PathBuilder.like(path)` starts a path with `path`'s fill rule and `openFill`, measured from an origin of its own.
  
  <!-- entry: api -->

### Patch Changes

- e973dcd: `pathLengthTable` and `pointAtLength` keep a finite length and a tangent for curves past 1e154 or below 1e-154.
  
  <!-- entry: fix -->
- 851a4d3: `anchorAtLength` answers the later anchor where a pen lift sits at the path's start, as it does elsewhere along it.
  
  <!-- entry: fix -->
- d764d06: Per-anchor colors blend smoothly where a trim inset, a dash end or a fill crossing cuts between two anchors.
  
  <!-- entry: fix visual -->
- a98ad34: A pin warp moves a part of a shape too thin to deform with the pins on that part, rather than with every pin on the shape.
  
  <!-- entry: fix -->
- 2c2ab71: Average anchors is disabled where the selected anchors already sit on their mean or name no anchor of the path.
  
  `averageAnchorsAt` returns false, changing nothing, when every anchor already sits on the mean.
  
  <!-- entry: fix -->
- 4fb8cbf: A boolean that falls back to flattening its curves keeps a small circle round. It now flattens to within a ten-thousandth of the inputs' size, at most half a unit.
  
  <!-- entry: fix -->
- ec44e4c: `sampleCatmullRom` answers finite points for anchors spaced past 1e154 or below 1e-154 apart, instead of `NaN`.
  
  <!-- entry: fix -->
- 4f264d0: Values held between two bounds go through geom's `clamp` and `clamp01` rather than local copies.
  
  A loupe whose `minFactor` is above its `maxFactor` now settles on the low bound, as `clamp` does, where it settled on the high one.
  
  <!-- entry: rank=-5 behavior -->
- bfc26b4: Every type a public signature names can now be written down by a consumer.
  
  Types the declarations named through private aliases are written out, or are geom's `Point` and `Rect`.
  
  <!-- entry: internal -->
- ece64a6: Path effects, `growRegion`, `mergeRegion` and `bendAlongPath` keep a far-out shape's fractions, measuring their result from an origin of its own.
  
  <!-- entry: fix -->
- ece64a6: `puckerBloatPath`, `roughenPath`, `zigzagPath`, `tweenPaths` and `bendAlongPath` keep the source path's `openFill`.
  
  <!-- entry: fix -->
- 36dac61: `ellipseShape` from `start: 0` to `end: 360` is the whole ellipse, closed. It is whole as `arcShape` and `trackShapeD` take it.
  
  <!-- entry: fix -->
- daba59f: `pathFaceArrangement`, `pathDivide` and `pathFacePieces` cut small curved shapes far from the origin as finely as near it.
  
  <!-- entry: fix -->
- 7a053e0: `pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` that is not a positive number. That includes zero, negatives, NaN and Infinity.
  
  <!-- entry: fix behavior -->
- acb38fe: `pathFaceArrangement` no longer reports a face's edge along a too-thin covered sliver as bordering uncovered space.
  
  <!-- entry: fix -->
- cbd9a26: A self-crossing fill with a hairline spike or a near-triple crossing fills all of its region, even-odd ones without the stencil.
  
  <!-- entry: fix visual -->
- 8c2d558: `trackShapeD` and the draw.io writer write a non-finite coordinate as `0`, not `NaN`, as the SVG writer does.
  
  Both now write their four-place numbers through `trimNumber`.
  
  <!-- entry: fix data -->
- af85c85: `len` and `distance` in `@weasel-js/geom/3d` measure very large and very small vectors, and `intersectRayPlane` meets planes along them.
  
  <!-- entry: fix -->
- af85c85: `nearestPointOnLine` and `nearestPointsRayLine` in `@weasel-js/geom/3d` project onto a line with a very short or very long direction.
  
  <!-- entry: fix -->
- e280844: A constraint on an open path's end anchor stays on it when an edit adds an anchor past that end.
  
  <!-- entry: fix -->
- b9a8c62: Corner specs carried through a split, rejoin or reversal stay on their own anchors in a path whose subpath opens after a `Z` without an `M`.
  
  <!-- entry: fix -->
- a3caa9d: The quadratic and NURBS curve representations answer a small curve's curvature instead of 0.
  
  Every curve representation's `curvatureAt` now holds for curves of any size.
  
  <!-- entry: fix -->
- 1dc92ce: Curve representations' `toPath` gives a path far from 0 an `origin`, so its points land on the anchors.
  
  <!-- entry: fix -->
- 9f6da2d: `@weasel-js/geom`'s optional `earcut` peer accepts any 3.x from 3.2.4, where it named 3.2.4 alone.
  
  <!-- entry: fix -->
- 15a78d8: Splitting, measuring, warping, and editing paths land exactly on a segment's end point where the parameter reaches 1.
  
  <!-- entry: fix -->
- 1cc8fea: `growRegion` grows every separate shape of a compound path outward, including one wound the other way from the rest, while holes still shrink.
  
  <!-- entry: fix visual -->
- 9a45d4a: `growRegion` with `join: 'round'` caps a U-turn outward at either end of a line or spike, instead of bowing one cap back into the shape.
  
  <!-- entry: fix visual -->
- 2b26641: A `length` or `equalLength` constraint opens a segment whose two anchors start on one point.
  
  <!-- entry: fix -->
- eec8a23: A path's length table measures straight segments with very large or very small coordinates at their true length.
  
  <!-- entry: fix -->
- 353033f: A path's length table answers anchor queries on the right subpath when a drawing command opens a subpath after `Z` with no `M`.
  
  The segment that opens such a subpath has no anchor of its own at its start, so it takes no share of the anchor range.
  
  <!-- entry: fix -->
- 4c0bb1b: `offsetCornerTraces` places a convex `square` corner outside a grown outline, so an offset path keeps that corner as an editable corner.
  
  <!-- entry: fix -->
- 4dff167: An `onPath` constraint keeps its anchor on the drawn curve through an edit that reverses its subpath.
  
  <!-- entry: fix -->
- 514f6ad: `pathCrossings` and `crossingStops` report where a single cubic segment loops over itself, so a trim can cut at a loop's crossing.
  
  <!-- entry: fix -->
- 81cc3f8: `constrainPathsEdit` drops an own constraint naming an anchor its path lacks, rather than applying it to another path.
  
  <!-- entry: fix -->
- 0f0c7e5: `pathToAnchors` turns a quadratic into the cubic tracing the same curve, so an anchor edit no longer bulges a path's `Q` segments.
  
  <!-- entry: fix visual -->
- ce89e1f: `nearestPointsRayLine` pairs a zero-direction line, a single point, with the ray's point nearest it.
  
  <!-- entry: fix -->
- 5b84935: `segmentBetween` answers the closing segment of a closed subpath of two anchors.
  
  <!-- entry: fix -->
- 308226e: `isAnchorSmooth` reads an anchor whose two handles point the same way as a corner, so fairing and handle drags leave such a cusp alone.
  
  <!-- entry: fix -->
- 57af464: `trimNumber` leaves a large number that already has no more decimals than asked as it is, rather than moving its last digits.
  
  <!-- entry: fix -->
- a20fc8c: `joinPaths` keeps each part's rounded corners and the `openFill` its open parts share, so a blended or repeated shape keeps its corners.
  
  <!-- entry: fix -->
- a2fbf00: `joinPaths` measures the joined path from an origin that covers every part, so a far part joined after one with no origin keeps its precision.
  
  <!-- entry: fix -->
- 1eb7552: The knife cuts a donut or two separate shapes without uniting them first, so the pieces keep their curves.
  
  <!-- entry: fix -->
- 7863d23: A lasso crossing only the gap between an unfilled open path's ends no longer selects it. `polygonIntersectsPath` with `filled: false` tests an open subpath's drawn line alone.
  
  <!-- entry: fix -->
- ec23b4e: `circlePath` throws a `RangeError` for fewer than 3 segments, and `roundRectPath` for no corner samples.
  
  They built empty or NaN geometry.
  
  <!-- entry: fix behavior -->
- de8f61d: `measurePath` and `pointAlongPath` answer in the path's own space for a path measured from an `origin`.
  
  So do `bendAlongPath`'s spine, `repeatAlongPath` and track paths, which read through it.
  
  <!-- entry: fix -->
- 28b5165: `mergeRegion` keeps a contour whole where runs of near-duplicate vertices sit, with no straight edges drawn across the shape.
  
  <!-- entry: fix visual -->
- ff70ebe: `mergeRegion` outlines two curves crossing nearly tangent cleanly, with no spikes or slivers between them.
  
  A synthetic bold glyph baked with round corners showed them where its strokes nearly touch.
  
  <!-- entry: fix visual -->
- 0f43324: `mergeRegion` cuts every edge crossing at one point at that same point, leaving no stray sliver of fill.
  
  <!-- entry: fix visual -->
- f4b9a4a: `mergeRegion` throws a `RangeError` for a `tolerance` that is not a positive finite number, where a zero tolerance used to erase the whole shape.
  
  <!-- entry: fix -->
- adb1290: A nonzero fill whose outlines overlap but meet only at vertices or shared edges covers the overlap once, or not where it cancels.
  
  <!-- entry: fix visual -->
- 9c507b5: `pathFromD` ends a path before an arc holding a number past the double range, with a warning, rather than dropping the arc silently.
  
  <!-- entry: fix -->
- 9c507b5: `pathFromD` draws an arc whose radius is vastly larger than its chord as the near-straight curve it is, instead of leaving it out.
  
  <!-- entry: fix visual -->
- ff4504e: The paths guide names `nearestOnPath`'s result field `distance` and the hit tests' option `flattenTolerance`, as the code has them.
  
  <!-- entry: fix -->
- 58f9d2e: A pin warp on a self-crossing even-odd path, such as a one-contour pentagram, deforms only the area the path fills.
  
  <!-- entry: fix -->
- c67bcfa: A pin warp moves the whole of a shape's fill, and every pin reaches where it was dragged.
  
  Its mesh no longer loses triangles, which left part of some shapes unmoved.
  
  <!-- entry: fix visual -->
- f04bbbc: A pin warp carries a point off its mesh (in a hole, a notch or past the outline) by the nearest triangle.
  
  <!-- entry: fix visual -->
- 5124d5a: Dragging a pin-warp pin moves the shape when another pin snapped to the same outline point.
  
  Pins sharing a point move it by the mean of their drags.
  
  <!-- entry: fix -->
- 3207a40: `distance`, `pointSegmentDistance`, `segmentT`, and `nearestOnSegment` stay finite and exact for points past 1e154 or below 1e-154 apart.
  
  <!-- entry: fix -->
- 70076bc: `poseFrameInverseOf` and `pathThroughPoseFrame` accept a `null` or `undefined` pose. They answer `null` and the path as it is, as `poseFrameOf` does, rather than throwing.
  
  <!-- entry: fix -->
- 6a9a3dc: Quadrant snap points center on the box a closed curve reaches, not its control points' box. A teardrop or a dome gets them where its outline is.
  
  <!-- entry: fix -->
- 5d75785: `reachToMeet` in `'curvature'` mode lengthens a straight end to the stroke ahead of it, as the other modes do, where it found nothing.
  
  <!-- entry: fix -->
- dd5a540: `pathDistanceToPoint` measures a rect path with a negative width or height from the square it draws.
  
  <!-- entry: fix -->
- 6fcc7aa: `mergeRegion` and `growRegion` read an open path's winding as they draw it, closed, whatever its `openFill`.
  
  An open path under `openFill: 'none'` merges unchanged and grows outward.
  
  <!-- entry: fix -->
- 56fda8d: `stationsAlongPath` and `repeatAlongPath` read a `count` that is not a finite number as unset rather than throwing.
  
  <!-- entry: fix -->
- f88d616: `resolveEasing` throws for a name like `'constructor'` or `'toString'` instead of returning an `Object` method as the easing.
  
  <!-- entry: fix -->
- 1c2c1ac: `reversePath` keeps a closed contour's anchor count when its closing edge is implicit, so reversing twice gives the original path back.
  
  <!-- entry: fix -->
- 1d8e163: `ringSignedArea` keeps a ring's sign and area however far from 0 it lies. A small ring far out keeps the winding the renderer and tessellation read.
  
  <!-- entry: fix -->
- e08d172: A rotated node far from 0 keeps its silhouette to the fraction. `rotatePathAbout` and `pathThroughPoseFrame` measure a far-out result from an origin, as `transformPath` does.
  
  <!-- entry: fix -->
- 429e80c: `roughenPath` roughens differently for seeds that differ only in their fraction or past 32 bits.
  
  Whole-number seeds roughen as before.
  
  <!-- entry: fix -->
- 002ff57: `schneiderFit` joins its cubics smoothly, so a fitted pencil stroke has no corner at each joint.
  
  A repeated first or last sample no longer pins its handle onto its anchor.
  
  <!-- entry: fix visual -->
- 7a7ea82: `segmentsCross` answers true for two collinear segments meeting end to end at one point.
  
  <!-- entry: fix -->
- 9521334: `schneiderFit`, `polygonFromPoints`, `polylineFromPoints`, `linePath`, `ellipsePath`, `regularPolygonPath` and `starPath` keep far-out fractions.
  
  Each measures a shape past `ORIGIN_THRESHOLD` from an origin of its own, so a freehand pencil stroke drawn far from 0 no longer snaps to float32's grid.
  
  <!-- entry: fix -->
- 12cfcfc: A shifted closed track read past its seam goes round the shifted track again. An open `at` or `nearest` past 1, as items placed past a run's end use, lands where it belongs.
  
  <!-- entry: fix -->
- 415e5b8: Sand and `simplifyAnchorsAt` leave a closed subpath starting on the anchor it started on.
  
  <!-- entry: fix -->
- 0ee2887: `snipPathsAtCrossings` cuts where a path crosses a closed outline at its start point, such as a rect's top-left corner.
  
  <!-- entry: fix -->
- 767af8a: `snipPathAt` removes one piece, not two, when the probe is nearest a crossing that sits on an anchor of the path.
  
  A closed subpath crossed only there comes back in `removed` once around, not twice.
  
  <!-- entry: fix -->
- c11f37e: A spiro curve beside a point snapped onto its neighbor keeps its own direction, where it used to be bent to arrive heading along +X.
  
  <!-- entry: fix -->
- e39dbc5: `splitByClosure` keeps each rounded corner on its own anchor after a subpath that starts without an `M`.
  
  <!-- entry: fix -->
- 98d2f9a: `stepLine` throws a `RangeError` for a step that is zero or not finite. A step of that kind has no multiples to hold a direction to.
  
  <!-- entry: fix behavior -->
- cf2ad81: Booleans on straight-line paths with overlapping contours honor the path's fill rule. An even-odd overlap, or one between opposite windings, stays empty, as with curves.
  
  <!-- entry: fix -->
- 60c082d: `tagTypedArrays` copies an object as `JSON.stringify` writes it, through its `toJSON` or its own keys. It tags and escapes the same values `typedArrayReplacer` does.
  
  <!-- entry: fix data -->
- 1e58c0d: `tessellate` fills a path with `openFill: 'none'` whose closed contour flattens to hundreds of thousands of points.
  
  <!-- entry: fix -->
- d3b462a: A nonzero fill covers a contour traced over another once, even where a vertex differs from it by rounding.
  
  <!-- entry: fix visual -->
- 49f1f5b: A translucent nonzero fill whose same-wound contours share edges or coincide draws the shared region once, not darker.
  
  <!-- entry: fix visual -->
- 1f05956: `trackRun`'s `nearest` finds the nearest point on the run itself, as `trackSlice` does. A point past one end of a run over part of a shape snaps to that end.
  
  <!-- entry: fix -->
- a8efdf5: `translatePath` gives a polygon moved far from 0 an origin, as `transformPath` does, keeping its precision.
  
  <!-- entry: fix -->
- 774e9cc: A trimmed stroke with a `nib`, or with per-vertex widths under a stretching metric, is cut where the same trim cuts a plain stroke.
  
  `polylineAtCurve` counts a corner split into two coincident points as one anchor.
  
  <!-- entry: fix visual -->
- 18f7289: `tweenPaths` from a closed contour to an open one gives the first shape, closed, at 0, and the second, open, at 1.
  
  <!-- entry: fix -->
- 34b8a3f: A tween's steps no longer jump between two shapes as a source is stretched.
  
  <!-- entry: fix visual -->
- e3148d0: A saved typed array holding an object where a number belongs loads with `NaN` there, rather than throwing a `TypeError`.
  
  <!-- entry: fix data -->
- 0d977b8: Add Pin places the pin on a pin-warped shape turned past 60°, since `unwarpPoint` now inverts such a warp.
  
  It now steps through the map's local Jacobian and returns the point with the smallest miss it found.
  
  <!-- entry: fix -->
- 12816b7: A pin warp that untangles a fold no longer corrupts the oldest step its descent remembers when it drops a step that saw no curvature.
  
  <!-- entry: fix -->
- aec0cec: A very wide stroke outlines in a fraction of the time, through `trianglesToPath`, `strokeToPath` and pdf's outlined strokes.
  
  A round stroke a million wide on a path 200 across, about 3,500 triangles, now unions in under a second where it took minutes.
  
  <!-- entry: perf -->
- 174070d: `zigzagPath` alternates sides across a closed contour's seam when the contour would otherwise have an odd number of points.
  
  <!-- entry: fix visual -->

## 1.19.1

### Patch Changes

- 71c3f85: `lerp`, and `lerpPoint` and the vector lerps built on it, give `b` itself at `t = 1` rather than a value an ulp away.
  
  <!-- entry: fix -->

## 1.19.0

### Patch Changes

- aaeec8d: `invert` returns null for an affine whose translation is `NaN` or infinite, as the 3D `invert` already did.
  
  <!-- entry: rank=-5 fix -->
- 65ee9a0: Layouts, bounds, legends and reports over hundreds of thousands of items no longer overflow the call stack. This covers, for example, a grid of a million nodes, a million pages, a polyline of a million points and a store of a million prefs records.
  
  <!-- entry: fix -->
- 8c4c266: Path booleans no longer throw `Unable to complete output ring` when two inputs have vertices a rounding error apart. When `polygon-clipping` throws, the operation reruns with coordinates snapped to a grid scaled to the inputs, finest first and never coarser than the kernel's `EPS`.
  
  <!-- entry: fix -->
- 6ae419d: `boundsOfPath` includes the origin a path with no opening `M` is drawn from, so its bounds cover the stroke the renderer draws.
  
  <!-- entry: rank=-5 fix -->
- f8a6830: Extend to next path is not enabled for an end that already touches a stroke, so it no longer records an undo step that changes nothing. `extendToMeet` reports no meet from such an end.
  
  <!-- entry: fix -->
- 9ec70fe: A box remap from a box of subnormal width or height keeps that axis's scale, as one from a box of no extent does.
  
  The rule is geom's new export `extentScale(from, to)`, which `boxToBox`, core's rect pose descriptor, and `remapRotatedLeaf` all read.
  
  <!-- entry: rank=-5 fix api -->
- d09a6c1: `fitAffine` judges whether its points are distinct against their own scale. One point repeated far from the origin answers null, and distinct points with tiny coordinates are fitted.
  
  <!-- entry: rank=-5 fix -->
- 42e088a: The 3D `invert` gives an affine matrix an inverse whose bottom row is exactly `0, 0, 0, 1`, so the inverse stays affine and inverts back.
  
  <!-- entry: rank=-5 fix -->
- 214a57e: `resolveSnap` and the snap flats under it keep a direction whose squared length leaves the double range, such as `[1e-300, 0]` or `[1e200, 0]`. The flats are `orthonormalize`, `solveLeastSquares` and everything built on them; a line locus with such a direction no longer snaps as a point.
  
  <!-- entry: rank=-5 fix -->
- 8a41dc2: `intersectSegments` reports every crossing's parameters inside 0..1, including one at the very end of a short curve.
  
  <!-- entry: rank=-5 fix -->
- 433a5ad: `mergeRegion` keeps an edge two contours share once, so a stroke no longer traces lines inside a merged fill. It also merges a contour drawn twice into one, welds corners within its snap of each other, and drops the zero-width spike two nearly tangent curves leave. Synthetic-bold outlines from `textToPath` and `textClusters` merge their glyphs this way, so they stroke only along the glyph's edge.
  
  <!-- entry: fix visual -->
- b1309b2: `@weasel-js/geom` adds `minOf` and `maxOf`, the least or greatest of a list of any length. Each answers as spreading the list into `Math.min` or `Math.max` does (`Infinity` or `-Infinity` for none, `NaN` for any `NaN`), but from a loop, so it never overflows the call stack, and optionally through a function of each item.
  
  <!-- entry: new api -->
- 01e5634: `nearestOnCubic` finds the true nearest point beside a fold in the curve or an end whose handle sits on its anchor. `nearestOnQuadratic` and `nearestOnPath` do too, through it.
  
  <!-- entry: rank=-5 fix -->
- 4ecaf12: The 3D `normalize` maps a vector along an axis to exactly that axis. So kernel3d's `planeBasis`, and the ground grid built on it, line up exactly with the world axes for an `up` that is not unit length, and grid snaps land on their grid values.
  
  <!-- entry: fix -->
- 3ed07dc: The 3D `normalize` gives a unit vector for one whose squared length is subnormal, such as `(0, 0, 2.4e-155)`.
  
  <!-- entry: rank=-5 fix -->
- 25b09cf: `@weasel-js/geom` exports the `{ "__raw": … }` wrapper that keeps lookalike values from being misread on load. `isRawWrapper` and the `RawWrapper` type test for it, and `typedArrayReplacerWrapping` is a `JSON.stringify` replacer that also wraps whatever values a caller's own reader would misread. `typedArrayReplacer` is that replacer with nothing extra to wrap. `@weasel-js/editor`'s `serializeReplacer` and `reviveTypedArrays` build on these.
  
  <!-- entry: api -->
- 867f10c: A pointer within reach of a guide snaps to it even when a grid line across it would pull it just out of reach. The grid then holds only the other axis: `resolveSnap` measures a target's reach where the targets alone move the probe.
  
  <!-- entry: fix -->
- d5a83f9: `@weasel-js/geom` exports `tokenizePathData(d)`, the SVG path-data reader behind `pathFromD`.
  
  It gives each command's letter as written and its numbers, reading an exponent's `e` as part of a number, `.5` and `1.5.5` as SVG reads them, and an arc's flags without a separator.
  
  <!-- entry: api -->
- 799636f: `pathToD` and `serializeSvg` write coordinates past about 1e302 as numbers, not `Infinity`. `trimNumber` writes such a number as the number it is.
  
  <!-- entry: rank=-5 fix -->
- c09afdf: `reviveTypedArrays` reads back a plain object shaped like a tagged typed array or a `{ "__raw": … }` wrapper as that plain object. `tagTypedArrays` and `typedArrayReplacer` write such an object inside a `{ "__raw": … }` wrapper, the one `@weasel-js/editor`'s snapshots already use, which `reviveTypedArrays` takes off without reading into what it holds. Everything else is written exactly as before, so older files read the same, unless one holds a plain object whose only key is `__raw`. `sceneToWire` in `@weasel-js/headless` still takes a snapshot whose arrays are already tagged.
  
  <!-- entry: fix data -->
- e36ca03: `tagTypedArrays` and `reviveTypedArrays` copy an object's own `__proto__` field as a field. An animator clip's key value keeps it through `bindClip`.
  
  <!-- entry: rank=-5 fix -->
- d83feb6: `intersectSegments` finds crossings on the part of a curve that runs past its chord's ends when its control points lie on the chord's line.
  
  <!-- entry: fix -->
- 7a7c2ef: `portControls` and `portCurvePoints` stay finite between ends whose distance, or its square, passes the double range.
  
  <!-- entry: rank=-5 fix -->
- f718790: `pathIntersectsRect` counts a rect touching a `rect` path's edge as intersecting, as it does for the same shape written as a polygon.
  
  <!-- entry: rank=-5 fix -->
- f0c159d: Repeat Along lays its copies end to end along the path, so a saved document's repeats land in new places.
  
  Each copy is as long along the path as the shape is wide. A count with no spacing puts the first copy's start at the path's start and the last copy's end at its end, rather than centering them on the ends, and `spacing` is the gap between one copy's end and the next one's start, not between their centers. On an open path a copy that `offset` slides partly off an end is kept; one slid wholly off is dropped. `stationsAlongPath` takes the copies' length as a third argument, 0 by default.
  
  <!-- entry: rank=10 behavior data visual api -->
- 886642a: `pointAtLength` at the end of a curve whose handle there is retracted gives the curve's own direction, not its chord's.
  
  <!-- entry: rank=-5 fix -->
- b1309b2: `runPlaces` and `placeAlongRun` no longer mark an item laid to meet a run's end exactly as past it.
  
  <!-- entry: rank=-5 fix -->
- eaff448: `simplifyPath` folds short straight pieces running in line with a long straight into it.
  
  `offsetPath` (`@weasel-js/stroke`) refits through it, so a mitered offset of a shape whose sides are not axis-aligned has one anchor per corner.
  
  <!-- entry: fix -->
- b1309b2: A typed array's `NaN`, `Infinity`, `-Infinity` and `-0` survive a JSON round trip through `tagTypedArrays`, which writes them by name. Files saved before still read as they did. An animation clip still refuses a typed array holding a non-finite number.
  
  <!-- entry: fix data -->

## 1.18.2

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

### Patch Changes

- b7ef242: Fix SVG import and PDF path output found in an audit.
  
  - `writePdf` places a path measured from an origin (far from 0) at its own coordinates instead of offset by the origin.
  - `parseSvg` reads `<rect>` `rx`/`ry` as SVG 2 does: a missing or negative radius takes the other's value, the two stay independent, each is clamped to half its own side, and either one at 0 gives square corners.
  - `parseSvg` gives an `<ellipse>` radius left out the other's value.
  - `pathFromD` reads a form feed between arc arguments as whitespace.
  - `parseSvg` multiplies a color's own alpha by `fill-opacity` / `stroke-opacity` rather than replacing it.
  - `parseSvg` reads `fill-opacity` and a color's alpha on `<text>` and `<tspan>`, and `serializeSvg` writes a run's fill opacity.
  - `serializeSvg`'s default `viewBox` boxes each path's stroke and marker heads, not just its geometry, so a stroked shape at the edge keeps the outer half of its stroke. Core exports `strokedBounds`, the box a stroke covers along a path, which it measures with.
- 206b78d: Fix geometry edge cases found in a third audit pass:
  
  - `pathFromD` draws an SVG arc whose radii are too large or too small to square in floating point (1e80, 1e-170), where it used to drop the arc.
  - `intersectSegments` reports where two collinear lines overlap or touch end to end, as it already did for curves; `pathCrossings` and the snap and trim built on it see those touches.
  - `cubicCurvatureAt` judges whether a cubic has lost its direction against the curve's own size, so a small curve no longer reads as straight.
  - `schneiderFit` and `fitCubicWithTangents` scale their handle and Newton guards to the curve, so a small curve fits the same handles as a large one.
  - `pathSignedArea` measures corner shapes as drawn, as bounds, hit tests and tessellation already did.
  - `splitSubpaths` cuts where a drawing command after `Z` opens a subpath without an `M`, writing the `M` it implies, so `splitByClosure` no longer files the closed subpath before it as open.
  - `@weasel-js/geom/3d`'s `normalize` keeps the direction of a vector whose squared length under- or overflows.
  - `bendAlongPath` keeps a sharp corner of its spine sharp, rather than blending the heading across it. Shapes bent along a spine with corners change.
- a78c393: - A nested timeline's `duration` now ends it: its events past that time no longer fire or book, and its sampled tracks hold where they stand at it, as a root timeline does at its own.
  - A timeline seeked from inside an event's handler goes on from where the seek landed: the rest of the span the frame crossed no longer fires, the events after the seek fire on the replay, and a seek from the last edge no longer calls `onDone` early or skips it at the end of the replayed pass.
  - `TimelineHandle.seek` throws a `RangeError` on NaN or an infinite time, which used to leave the timeline stuck.
  - `easeInSine` and `easeInBack` now return exactly 1 at t=1, and `easeOutBack` exactly 0 at t=0, so a tween with a discrete `interpolate` lands on `to`.
- cfe8a8a: geom's 2D `invert` and `@weasel-js/geom/3d`'s `invert` refuse the same matrices: one too ill-conditioned to invert meaningfully, its condition number (the 1-norm of the matrix times that of its inverse) at or past 1e12, judged on the linear part, so translation never counts. One rule inside geom decides it for both. The 3D `invert` used to accept a matrix as uneven as `scale(1e6, 1e-7, 1)` and a projection with a 1e-12 near plane, and now refuses both; every camera kernel3d builds still inverts.
- b93c1dd: Fixes from an audit of ui-logic, editor and the icon packages, and one definition each for decisions several packages answered separately:
  
  - The icons plugin reads the namespace of an `icons.gen` compiled to JavaScript, so its `icon()` calls are rewritten as a TypeScript one's are.
  - Releasing an icon table a second time no longer bumps the registry's version and notifies its subscribers.
  - `envPx` reads a token set to a bare `0` as 0px, as CSS does, instead of using its fallback or throwing.
  - New in geom: `trimNumber(n, places = 6)`, which pathToD, svg and the renderer's mesh writer now share. The mesh writer kept four decimal places where its comment said it matched svg's six; it now writes six.
  - New in geom: `rectBetween(ax, ay, bx, by)`, the rect two corners span, used by core's drag rect, marquee, area select, anchor marquee, insert extent, measurement and parallax, and by diagram's segment boxes.
  - New in registry: `freshId(base, taken, opts)`, the first free numbered id, used by core's `nextPageId`, diagram's stage, wire, group and sequence ids, and labkit's snapshot names.
  - paint exports `byteHex` and `lerpHueDeg`. core's `withAlpha01` and p-touch's lbx colors write hex through the first. theme's ramps blend hues through the second, so two anchors exactly opposite now blend the positive way round, as CSS's `shorter` does, where before they went the negative way.
  - gestures' `matchKey` takes a readonly key list, and routing's key bindings match through it.
  - ui-logic's `clampTo` is now geom's `clamp` under another name, and is deprecated.
- 89b2c65: Fixes from a second audit of the geometry kernel and stroking, on degenerate input:
  
  - `intersectSegments` reports where two collinear lines overlap when their points only round onto one line; it reported one crossing at an arbitrary place along them about a third of the time. A cut that doubles back along its own line no longer closes a degenerate loop when splitting a path.
  - `intersectRayAabb` and `Bvh.raycast` miss every box along a ray with a NaN component, as `intersectRayPlane` does; they hit every box at t = 0.
  - A length table measures a straight segment with a non-finite point as no distance, as it already measured such a curve; one bad point made the whole path's length NaN.
  - `resamplePath` reads a count that is not a finite number as no count; NaN dropped every anchor after the first, and Infinity never finished.
  - A dash offset that lands exactly on a zero-length dash draws its dot at the line's start, as the dash does anywhere else along the line.

## 1.17.3

### Patch Changes

- 13c6f66: `pathFaceArrangement`, `pathFacePieces`, and `pathDividePieces` (and so the Divide boolean) now put each face's corners where two input curves cross cleanly on the curves' own intersection, found by Newton's method from the flattening's crossing. The faces, their covers, and their neighbors stay exactly as the flattening cut them. A crossing stays where the flattening put it when the curves meet nearly tangent, or when moving it would take it farther than the flattening could have misplaced it (2·`tolerance`/sin θ for chords meeting at angle θ) or past another crossing along either curve.

## 1.17.2

### Patch Changes

- dd926dc: `@weasel-js/geom/booleans` exports `pathFaceArrangement(paths, { tolerance })`: the faces paths' outlines cut the plane into, each one connected region with its holes, naming the inputs that cover it, with curved edges kept as pieces of the input curves. It also lists which faces share edges and how long a stretch, with `-1` for the side no input covers. It cuts and traces the arrangement on a fine flattening, so curves that touch or run nearly along each other (glyph tops and bottoms tangent to one line, say) no longer drop it to polylines, and there is no segment ceiling: Inter's 94 printable ASCII glyphs overlaid in one cell give 41,517 curved faces in 0.77 s on an M5 Max.
  
  `pathFacePieces` is now `pathFaceArrangement`'s faces, and `pathDividePieces` groups those faces by cover. Both keep curves for any input rather than falling back to the flattened clipper, and a path whose own contours overlap is one face rather than several. Crossing points come from the flattening, within `tolerance` (by default a hundred-thousandth of the inputs' extent) of the exact crossing.
  
  Curve booleans now cut a cubic that crosses itself where it does, instead of handing the whole operation to the flattened clipper, and their outline cut finds candidate pairs by a sweep rather than testing every pair. `intersectSegments` takes an optional `maxHits`.
- 90024bc: Trim segment and Extend to next path now reach a stroke as far on screen as every other picker does under non-uniform zoom; they used to take the smaller of the two axes' world extents and could miss a stroke a few pixels from the click. geom adds `pxReach(px, scale)`, the one conversion of a screen-pixel radius to a world distance that core's anchor clicks, rig, Girth and Smudge now share.

## 1.17.1

No changes in this release.

## 1.17.0

### Patch Changes

- 6539d70: Double-clicking a balance grip to equalize a segment's handles now moves every image of both handles under a `pathSymmetry` dep, as dragging the grip already did; it used to change only the clicked segment and leave a symmetric path lopsided. `equalizeSegmentHandles` takes the symmetries as an optional fourth argument.
- b497b07: `pathToAnchors`, and every reshape built on it (`resamplePath`, `simplifyPath`, `openPathEnds`, and the rest), no longer throws "L without prior M" on a path that draws on after a `Z` with no `M`, such as a command stream written by hand. The segment after the `Z` starts a subpath at the closed one's start, as `forEachSegment` and SVG read it.
- 75ef6d9: `PathBuilder` writes the moveto a drawing command implies after `close()`, at the closed subpath's start, as `pathFromD` does for SVG data, and so does a builder seeded by `PathBuilder.fromPath` from a closed path. Left implicit, the anchors after it were numbered one apart by the walkers that count that start and those that do not, so the Girth tool read each per-vertex width there from the anchor before it.
- 12e9c39: `mat3.minScaleOf` keeps the smaller scale of a matrix that stretches far more one way than the other. It took the difference of two nearly equal squares, so a stretch of 1e4 by 1e-4 came back 22% off and one of 1e5 by 1e-5 came back 0. It now divides the determinant by the larger scale.
- 9d25103: `pathFromD` writes the moveto SVG implies when a drawing command follows `Z` (`M0 0 h10 v10 z l5 5`), so the subpath after it opens with an `M` at the closed one's start. Left implicit, the path's anchors were numbered differently by the walkers that count the start and those that do not, and its corner shapes were never drawn.
- 3b08834: `cubicBounds`, `cubicAxisExtremaTs`, and `boundsOfPath` find the turn of a cubic whose cubic coefficient is only rounding, such as a quadratic elevated to a cubic far from 0. They solved the derivative with the textbook quadratic formula, which loses the root to cancellation there, and could miss the curve's furthest point by most of its width. Path snapping's extreme points used the same formula and now share the stable one.
- ceff0c3: `trackSlice` of a path or any other read-through shape finds the stretch's own nearest point. It clamped the whole shape's nearest point to the stretch, so on a path that bends back, a point beside another part of it answered at the stretch's end and at that end's distance rather than at the nearest point of the stretch.
- 454e8e1: The selection outline can follow a node's shape instead of its box. Set `outline: { follow: 'shape' }` on the `selectionOverlay` slot, or on `createSelectionOverlayLayer` / `createSelectionOutlineLayer` with `scene`, and each node's silhouette is stroked outward from its drawn edge (past its own stroke, when it has one) at the outline's width in screen pixels. An open path, such as a wire, is outlined around the band its stroke covers. A group, an unstroked open path, or a node with no outline to trace keeps its box, and `pad` applies to boxes only. Additive; the default stays `'box'`. An `outline` given without a `paint` now keeps the default color rather than painting nothing.
  
  `nodeOutline` takes an optional pose and silhouette context, for reading a node's outline somewhere other than its stored pose.
  
  `DiagramView` outlines selected shapes along their outlines, and an item carried over a shape highlights the shape rather than its box; a container keeps its box in both.
  
  `@weasel-js/geom` exports `flatSubpaths`, a path flattened into point runs split by whether each encloses area.
  
  `@weasel-js/renderer` no longer throws `RangeError: offset is out of bounds` cutting an inner or outer stroke against a fill made of sliver triangles.

## 1.16.2

### Patch Changes

- 944faa2: New package `@weasel-js/dither`: `ditherPixels` quantizes exported pixels to 1-bit ink by threshold, Bayer, Floyd–Steinberg or Atkinson, keeping protected regions at plain threshold, and `dither` is the same threshold and Bayer as a live renderer effect, on the screen grid or an output target's dot grid (`gridOnScreen`). The renderer gives every effect pass `u_windowOrigin`, where its buffer sits in the drawing buffer; a layer group's effect thunk now receives `LayerDims`, with `dpr`; geom exports `OutputGrid`.
- 847875c: Keep a scene's marks on an output target's dot grid. The document holds the grid as `kit:outputGrid` (`OUTPUT_GRID_KEY`), so setting it is an undoable edit. A scene's new `quantize` option takes a `QuantizeRule`: its `stored` half answers the pose or data the document holds on the grid, and runs on every committed write, on every node when the grid changes (in the same undo entry), on a document as it is built or loaded, and on resize, move and insert previews; its `drawn` half answers where the scene walk draws a node, while picking keeps the stored pose. core adds `quantizeSize` and `outputGridOf`; geom adds `snapToPitch` (whole dots, never below one) and `alignToGrid`. The `insert` dep gains `peek`, the node `build` would insert with no id minted and the palette not advanced, which core's insert dep and diagram's stencil insert implement; an `insertPreview` overlay's new `lands` fits the preview to where the quantize rule lands the shape.

## 1.16.1

### Patch Changes

- 3afef45: A point at a length along a curve is about five times faster: `measurePath(...).at()` on a path of four cubics went from 0.40 to 0.077 µs and `pointAtLength` from 0.40 to 0.093 µs (M3 Max, median of 8 runs each), and a 1,000-vertex `bendAlongPath` on a curved spine from 3.3 to 1.8 ms. Answers are still the exact point on the curve, solved to the same tolerance as before. Each curved segment's length table now also keeps the speed at each step and how precisely each step can be measured, so a query usually costs one four-point measurement and one Newton step.
- 5a2e82a: The path hit tests (`pointInPath`, `pathIntersectsRect`, `polygonIntersectsPath` and the rest) flatten a path once for each tolerance and reuse that outline, instead of flattening it again on every call. Testing many points against one path is much faster: a test of about 11,000 grid points against two curved outlines at a 1e-4 tolerance went from 3.6 s to 64 ms. As with the length tables, the cache is keyed on the path object, so a path must not be changed in place once it has been hit-tested.

## 1.16.0

### Patch Changes

- 63056ee: A stroke can now draw only part of its path. `Stroke.trim` is a `StrokeTrim`, `{ start?, end?, pace? }`, and the stroke draws the stretch between `start` and `end` in the order the path was authored. Each edge is a `TrimAt`: a bare number is a fraction of the whole path, `{ length }` an absolute distance, `{ anchor }` a vertex index (`2.5` is halfway along the segment after anchor 2) and `{ subpath }` a subpath index. `pace` (`TrimPace`) says what a fraction is a fraction of: `'length'` (the default) moves at constant speed, and `'anchor'` gives every segment an equal share. An edge omitted is the path's start or end, and a window whose start is at or past its end draws nothing. Lengths are exact arc lengths in the path's own space, so the cut doesn't move with zoom or flattening tolerance. Tween `end` from 0 to 1 to draw a line on, then `start` after it to draw it off.
  
  `markerStart` and `markerEnd` sit at each visible run's ends, so an end arrow rides the growing line; a run cut from a closed subpath takes neither. `markerMid` shows on the vertices inside the window. Dashes keep the pattern the untrimmed stroke has, so drawing on reveals the pattern rather than sliding it. Picking hits only the visible part of the stored trim. SVG and PDF export write the visible geometry, with curves split rather than flattened. SVG also writes `stroke-dashoffset` where a run starts mid-pattern. Import recovers no trim. Outlined text ignores its stroke's trim, since each glyph is stroked on its own.
  
  To animate a trim without ops or undo, `Animator.trimOverrides` is a `TrimOverrideRegistry` (with `TrimOverride` and `TrimEdge`), read at draw time the way vertex-color overrides are. `<SceneCanvas animator>`, `<SceneViewCanvas animator>` and `MinimapCanvas` paint it and repaint when an override is set or cleared. `renderSceneToCanvas`, `renderSceneToPixels` and `createPathLayer` take `trimOverrides` beside `colorOverrides`. core exports both as one `PaintOverrides` type, which each of those argument types extends. `NodePaintCtx.trim` and `NodeInk.trim` carry a node's trim to its painter. In diagrams, `EdgeStyle.trim` trims an edge, and `DiagramViewProps.animator` animates it by the edge's scene node id. The draw.io, Mermaid and DOT writers warn when they drop a trim, and the scene reader reads it back.
  
  New exports:
  
  - paint: `StrokeTrim`, `TrimAt`, `TrimPace` and `strokeTrimKey`, a stable cache key per trim. core re-exports the three types.
  - geom: `lengthTable`, `pathLengthTable`, `LengthTable`, `LengthRun`, `LengthSpan`, `lengthAtAnchor`, `anchorAtLength`, `lengthAtSubpath`, `lengthAtSegmentFraction`, `closingAnchor` and `pointAtLength`: exact pen-order arc length over 2D or 3D runs of lines and Bézier curves. Also `curveSpan`, `lengthAtCurve`, `runSegments`, `CurvePosition` and `CurveSpan`, which name a place on a path as a segment and curve parameter so every flattening cuts at the same point. Also `segmentLength(coords, dim, a?, b?)` and `segmentTAtLength(coords, dim, length, total?)` over flat control points, and the new fields `StrokeHitTestOptions.span` and `Polyline.closeAnchor`. In `geom/tessellate`: `polylineAtCurve` and `PolylinePlace`. In `geom/3d`: `pointAtLength3`.
  - stroke: `resolveTrim`, `trimSpan`, `trimmedPath`, `TrimmedPath`, `trimmedRuns` and `TrimmedRun`. `splitForDash` takes an optional `phase`.
  - animator: `ColorOverrideRegistry.subscribe`.
  - svg: `SvgStroke.trim` and `SvgStroke.dashOffset`. svg now depends on `@weasel-js/stroke`.
  
  Breaking and behavior changes:
  
  - `buildSceneViewCommands` (core) takes a `PaintOverrides` object as its seventh argument instead of a `ColorOverrideRegistry`. Pass `{ colorOverrides }` where you passed the registry.
  - `ColorOverrideRegistry.has(id)` (animator) no longer counts a target that was asked for and never moved. It is true only for an override from `set`, or for a target an animation has committed.
  - `measurePath` and `pointAlongPath` (geom) now measure exact arc length rather than a flattening. Lengths and points move by up to a few hundredths of a unit on curved paths, and a label at 0.5 now sits where a trim at 0.5 cuts. `flattenTolerance` now affects only the headings and the `nearest` search.
  - Rounded corners are measured by their exact arc length rather than by a fixed 32-step table, so corner segment lengths change slightly.
  - `pathThroughPoseFrame` (geom) rounds a path's `corners` before applying a stretch or skew, as the renderer does, and returns them already rounded. A uniform frame still keeps them as corners.
  - `extractPolylines` records, in `closeAnchor`, the anchor of a closing point it drops as a duplicate of the first.
  - Diagram edges whose style sets no width now draw at `EDGE_STROKE_WIDTH`, 1.5, instead of 2 (`DEFAULT_EDGE_STROKE` and `themeEdgeStroke`).
  - `svgPaintFromKit`, `svgStrokeFromKit` and `SvgKitPose` moved to their own module in svg; they are still exported from the package root.
- f9cfd00: Degree and radian conversions in these packages use geom's `DEG_TO_RAD` and `RAD_TO_DEG` instead of
  writing `Math.PI / 180` out by hand. Results are unchanged up to floating-point rounding.

## 1.15.2

### Patch Changes

- c6edab2: `@weasel-js/geom` exports one definition of each angle operation the packages used to write by hand:
  `DEG_TO_RAD` and `RAD_TO_DEG`, `wrapAngle(a, half?)`, which wraps radians to the half circle either
  side of zero, and `wrapPositive(a, period?)`, which wraps to `[0, period)` (radians by default, pass
  `360` for degrees). A half turn has two names, so `wrapAngle` takes a `HalfTurn` saying which one it
  returns: `'max'` (the default) gives `π`, `'min'` gives `-π`, and `'sign'` gives the one with the
  input's sign.
- a4138b6: `@weasel-js/geom` states the nearest point of a segment, point distance and lerp once, in any
  dimension, and every tier answers through that one rule.
  
  - `@weasel-js/geom/nd` adds `segmentT`, `closestPointOnSegment`, `pointSegmentDist`,
    `pointSegmentDist2`, `distance`, `distance2` and `lerp` over plain number arrays.
  - The root barrel adds `segmentT` and `pointSegmentDist` over loose scalars, which allocate nothing,
    beside the existing `pointSegmentDist2`; `distance`, `distance2` and `lerpPoint` over `Point`; and a
    scalar `lerp`.
  - `@weasel-js/geom/3d`'s `closestPointOnSegment` and `lerp` now go through the same rule, so a planar
    problem gets the same numbers in 2D, 3D and `nd`.
  
  A segment's parameter is clamped to [0, 1] and is 0 on a zero-length segment; at `t = 1` the nearest
  point is the far end exactly. `nearestOnLine` and the private copies in core's measurement hit test,
  animator's auto-skinning, diagram's route and label code, stroke's edge test, path-tools'
  extend-to-meet and guides' layout snaps now call these, so their distances can move by a rounding
  step (`Math.hypot` became a square root of the summed squares).
  
  Corner shapes (`cornerShapePieces`) now fit the true superellipse within `CORNER_FIT_TOLERANCE` for
  every finite `k`. Past `|k| ≈ 9` they strayed up to nine times the tolerance off the curve's straight
  legs, because the fit stepped in an angle that crowds those legs into less than a double resolves;
  it now steps evenly along each leg. The same corners draw with about a third fewer cubics.
- 5a0375b: `clamp` now returns `lo` whenever `lo > hi`, as its documentation always said. It used to return `hi`
  for any `v` above `lo` in that case. Inside normal bounds nothing changes, and `NaN` still passes through.
  
  New exports from `@weasel-js/geom`:
  
  - `clamp01(v)` holds `v` to `0..1`, and `NaN` passes through.
  - `rectsOverlap(a, b)` tests two `{ x, y, width, height }` rects for shared interior, so rects that only
    touch answer false. `rectsIntersect(a, b)` counts touching edges and corners.
  - `boxesIntersect(a, b)` is `rectsIntersect` for `[minX, minY, maxX, maxY]` boxes.
  - `rectContainsPoint(r, x, y)` counts every edge as inside. `rectContainsPointHalfOpen(r, x, y)` leaves
    the right and bottom edges outside, so rects that tile a plane never both claim a point.
  - `unionRects(rects)` gives the smallest rect around any number of rects, or `null` for none.
  - `ringSignedArea(coords, start?, end?)` gives the signed shoelace area of a flat, unclosed ring. It is
    positive when the ring runs counterclockwise with y up.
  
  Core, kernel3d, ui, svg, renderer, diagram, guides and path-tools now use these instead of their own
  copies, and each replaced copy returns what it did before.
- 5f6111b: `@weasel-js/geom` exports `viewWorldToScreen(view, p)`, `viewScreenToWorld(view, p)` and
  `viewRectToScreen(view, rect)`, which convert between world and screen through a `View` directly;
  `@weasel-js/core` re-exports them. Core, guides, diagram, hud, labkit and path-tools now use them in
  place of their own inline copies of the same arithmetic.
  
  Under a flipped view (a negative `scale` axis), diagram overlays, labkit lens hit boxes and the
  path-edit marquee now get a rect with a positive width and height. labkit's camera zoom keeps a
  flipped axis flipped instead of turning it back to positive.

## 1.15.1

### Patch Changes

- 2992b55: Dependency updates: `@msb235/blits` 0.16.1 (core, animator, clock, labkit), `earcut` 3.2.4 (core, geom's peer
  range, labkit), `react-aria` 3.53.1 and `react-aria-components` 1.22.1 (ui), and `magic-string` 1.4.5, `oxc-parser`
  0.156.0 and `unplugin` 3.7.0 (icons-plugin). geom's `earcut` peer is an exact pin, so a consumer installing geom
  beside its own `earcut` needs 3.2.4.

## 1.15.0

### Patch Changes

- b7d362d: An even-odd fill whose contours neither cross nor touch now tessellates to an ordinary triangulation (`earcut`, rings
  nested an odd number deep cut as holes) instead of a per-contour fan with `requiresStencil`, so the renderer stages it
  into the batched run like a nonzero fill. Contours that cross, touch, or overlap are first rebuilt as the boundary of
  their even-odd fill, the way crossing nonzero outlines already were, and a contour of no area is dropped; only a fill
  whose crossings would cost more than `MAX_EVENODD_RESOLVE_WORK` (now exported from `@weasel-js/geom/tessellate`) to
  resolve keeps the stencil fan.
  
  The stencil's cover pass now paints each pixel of an even-odd fill once: a translucent fill whose fan overlapped
  itself, such as a concave outline, used to blend once per overlapping triangle and come out too opaque.
- a95d3a4: Extend to next path now eases a curved end out of its bend instead of running it straight on: the
  extension starts with the end's curvature, lets it fall linearly to zero (an Euler spiral) over the stretch
  that turns it a further `easeTurn` (30° by default), then runs straight, so tangent and curvature both stay
  continuous where it joins. `extendToMeet` searches along that curve for the first stroke it meets.
  
  geom: a new `'eased'` `LengthenMode` for `lengthenPathEnd` and `lengthToward`, `extensionPieces` and
  `easeLength` for the curve an end grows along, and `mode` and `easeTurn` options on `extendToMeet`
  (default `'eased'`) and `lengthenOpenEnd` (default `'tangent'`). `extendToMeet`'s `distance` is now arc
  length along the curve.
  
  path-tools: the `extendToMeet` action declares `params` (`shape`: Eased or Straight, `easeTurn`), so its
  settings appear in the last-operation panel after a click or the command; `lengthenPath` accepts
  `mode: 'eased'`.
- 30bf607: `harmonizeAnchors` no longer reports a change for a path that is already curvature-continuous. Stored in single
  precision, such a path re-solved about 1e-4 away from itself, past the old 1e-6 threshold, so Harmonize curvature
  stayed enabled and each run pushed an undo step that moved nothing visibly.
- 48b6c4c: An action can declare its params as a form, `Action.params` (a `@weasel-js/prefs` group of labels, ranges, steps,
  and defaults). An immediate run of such an action that commits one history entry becomes the actions tree's last
  operation, read with `useLastOperation()` / `useLastOperationStore()` (or `lastOperationOf(registry)`). Its
  `adjust(patch)` undoes that entry, puts back the selection the run started from, reruns the action with the patch
  over the values it used, and keeps the new entry in place of the old one, so the history still holds one entry. Any
  other history step, an undo or redo, or `dismiss()` clears it. The values last used become the action's params for
  the rest of the session, under any tuning. Core publishes a `selectionSnapshot` dep that captures the node selection
  and the anchor selection together, which the rerun restores.
  
  `@weasel-js/ui` adds `<LastOperationPanel>`, which draws the last operation as a form titled with the command's label,
  adjusting it on each change and dismissing it from its close button; it renders nothing while there is none.
  
  `bridgePaths` and `bridgeAnchors` declare their Tension (`BRIDGE_PARAMS`), `resamplePath` its count, spacing, corners,
  and tolerance (`RESAMPLE_PARAMS`), and `addExtremeAnchors` a new Turns param (`ADD_EXTREMES_PARAMS`). `resamplePath`
  is now an immediate command committing one entry, where it was an ongoing action previewed through `begin`: code
  driving it with `useOngoingAction` must trigger it instead. `addExtremeAnchors` takes `params.axes` — `'xy'` (the
  default), `'x'`, or `'y'` — and geom's `segmentExtremaTs` and `addExtremaAnchors` take the same choice as a last
  argument (`ExtremaAxes`).
  
  <!-- bump-approved: minor: maintainer — 1.15.0 release requested 2026-10-31 -->
- fce0494: A node can now declare points of its own that a move snaps, through `<SceneCanvas snap={{ anchors }}>`
  or `createSnapSession2d({ anchors })`: a function from a node id to points in that node's box frame,
  such as a cabinet's hanger holes. Each becomes a probe of the new role `'anchor'`, offered only to a
  source whose `roles` list it, so a grid can land the holes on a pegboard's while alignment and spacing
  keep measuring the box.

## 1.14.2

No changes in this release.

## 1.14.1

No changes in this release.

## 1.14.0

### Patch Changes

- e974dba: The curve-preserving booleans and pieces no longer flatten when outlines coincide. Two inputs that share a stretch of one line or curve (a shape and a copy of it, the same circle drawn from another start point, two faces of a divide united back together, a rect along a half disk's straight side) are cut where the shared stretch starts and ends, and the pieces along it become one edge both inputs own, so the result keeps its curves. `pathUnion(a, a)` gives back `a`'s own cubics.
- 30582cb: `pathUnion`, `pathIntersect`, `pathSubtract` and `pathExclude` keep curves. Where any input has a quadratic or cubic, the outlines are cut where they cross, each piece is kept or dropped by the winding on its two sides, and the result's curves are pieces of the inputs' curves: two circles united where they do not touch come back as their own cubics. This changes their output, which used to be straight segments only. Inputs of straight lines only, inputs over 4096 segments, and the cases the curve path declines (outlines that coincide or share a stretch, a cubic that crosses itself) still go through `polygon-clipping` and come back flattened. `pathDivide`, `pathCrop`, `pathTrim`, `pathMerge` and the face pieces still flatten.
- 2999820: `pathDivide`, `pathDividePieces`, `pathFacePieces`, `pathCrop`, `pathCropPieces`, `pathTrim` and `pathMerge` keep curves, as `pathUnion` and the other three booleans already did: each curve in a piece is a piece of an input curve, so a circle no other input touches comes back as its own cubics. This changes their output, which used to be straight segments only. They fall back to `polygon-clipping`, flattened, in the same cases the four booleans do. Signatures are unchanged.
- 6d5f7c2: `@weasel-js/geom/3d` adds `quatMultiply`, `quatConjugate` and `quatRotate`: composing two rotations, undoing one, and rotating a vector by one. Additive API.
- 14f8583: `@weasel-js/geom/nd` exports `createSettledCache()`: a value built only once its source holds still. Each `read(key, build)` passes the source's key as a tuple; the first read at a new key answers null, and the second at the same key builds and keeps the value (`reads` moves which read builds it, and `reads: 1` makes it a plain memo). Keys match element by element under `Object.is`. This adds API.
  
  Core's pick index, the diagram port and label indexes, and kernel3d's snap box index now use it, in place of three copies of that rule. They build at the same reads as before.
- 783756a: A scoped container's grid runs in the container's own frame: from its corner, along its axes, so
  it turns when the container does. `sceneGridRegions` gives each region its `frame` and, without an
  `outlineOf`, the outline the container draws; the grid layer draws a region's lattice in that
  frame, and `pointToGridCell`, `useGridCellHover` and `createCellHighlightLayer` count and draw a
  cell in it. `gridSnapSource` rounds in the same frame, read through the new
  `SnapCollect.frameOf`, which a scene session fills from `sceneBoxFrames`. This changes behavior
  for an unturned container too: its lattice now starts at its corner rather than at the grid's
  origin. A subject spread over two containers still snaps on the world lattice.
  `sceneGridRegions` now takes a `Scene`, and `GridRegionScene` is gone. geom adds `boxFrameOf` and
  `pxExtentInFrame`.
- e7fca17: `@weasel-js/geom` adds `joinPaths(parts)`, which joins polygon paths into one `'nonzero'` compound path measured from the first part's origin, re-measuring any part that has another. `textToPath`, `textToPathsByPaint` and `textClusters` join their glyphs through it, so text set far from 0 keeps an origin instead of dropping it, and a decoration rule there is measured from one too. A derived path made of several parts (a blend, a repeat) joins through it as well.
- a58fb4f: Every reader of a `PolygonPath`'s coords now reads them where its `origin` puts them: hit-testing and marquee/lasso picking, distance, anchors (`pathToAnchors`, anchor editing, corner expansion and restore), the booleans, `pathToD` and SVG export, cubic contours, puppet meshes, pose interpolation, derived parts, path warps, diagram connectors, and skinning. `translatePath` and `rotatePathAround` move the origin rather than the coords, and `anchorsToPath` given `like` writes back from its origin. This adds API: `worldCoords`, `pathPoint`, `originOf`, `addOrigin` and `coordsFrom` read and write coords in a path's own space.
  
  Paths far from 0 now get an origin where they are made: past `ORIGIN_THRESHOLD` (16,384), `anchorsToPath` without `like` (the pen tool), `pathFromD`, the booleans, and SVG import measure the path from `originFor`, the rounded center of its points. `PathBuilder.autoOrigin()` and `transformPath`'s `{ autoOrigin: true }` opt a producer in. A path near 0 is built as before.
- 8e6ed97: A `PolygonPath` can carry an `origin`, the point its `coords` are measured from, in doubles; a `Mesh` built from one carries it too. This adds API. Far from 0 a float32 coordinate loses its fraction (at x = 262,144 it sits on a 1/32 grid, 2 px at 64x); measured from an origin beside the shape it keeps it. `PathBuilder.setOrigin(x, y)` builds such a path from points given in the path's own space.
  
  The renderer draws one where its origin puts it, batched or by its own draw, filled, stroked, clipped, and culled. `tessellate`, `tessellateStroke`, `markerHeads`, `strokeToPath`, `transformPath` and `boundsOfPath` honor it, and so does a node's stroked bounds.
- 6b1b532: `findPathSnaps` and `findPathSnap` look up a probe's targets and segments in a bounding-volume tree built the first time an index is asked, instead of scanning every target and segment of every path on each probe. A snap over many paths now costs what the paths near the probe cost. The hits are the same, in the same order. An axis whose `scale` is 0 now reaches every target along it for the tangent, perpendicular and nearest kinds too, as it already did for the rest.
- 9ef7751: `warpPath` refits a warped path with fewer anchors. In the refit it shares with `simplifyPath`, each cubic now runs as far along the samples
  as one cubic can follow within the tolerance, and when the least-squares fit falls short, a search
  over its two handle lengths looks for one that holds. `warpPath` also samples more densely where
  the warp bends a segment. A puppet-warped bar pushed into an S refits with 11 anchors where it took
  22, and a pulled 24-segment star with 59 where it took 96. The refit costs about twice as long: the
  star's goes from 1.6 ms to 3.4 ms on an M-series Mac.
- 2e4943e: `trackRun` takes a `direction: 'ltr' | 'rtl'` option and reports it on the run. Under `'rtl'` the run starts at its right end on the side it stands on, `tangent` points the way it reads, and each item is still tipped upright as left-to-right reading would tip it. A curved `Bar`, segmented row, `RadioGroup`, `TabList` and `PageTabs` read their root's computed `direction`, so in a right-to-left locale item 1 sits at the right end as it does laid out straight, and the chevron past a scrolled run's end points out of the end it is at.
- 8e2c8c8: Three live path effects of one shape: Roughen, Zigzag, and Pucker & Bloat. geom adds the math as `roughenPath`, `zigzagPath`, and `puckerBloatPath`, each with its options type. Core adds `RoughenEffect`, `ZigzagEffect`, and `PuckerBloatEffect` to `PathEffect`: a path-effect node of one of these kinds has one source, `[shape]`, and paints it changed in its own fill and stroke. path-tools adds `roughenAction` (Alt+Shift+G), `zigzagAction` (Alt+Shift+Z), and `puckerBloatAction` (Alt+Shift+K) to `pathEffectsPreset`, each with a `path-tools:` glyph. Each makes one effect of every selected shape, just over it, and hides the shape while the effect shows it; Edit Path Effect, Expand to Paths, and Release work on them as on the others. This adds API.
  
  <!-- bump-approved: minor: maintainer — 1.14.0 release requested 2026-10-29 -->
- 0fc0e50: A thick stroke flattens its path so its edges, half a width out, stay within the flatten tolerance of the true ones,
  in place of capping every piece at 10° of turn. A bend whose edges sit far out still subdivides as finely as it
  needs; a wiggle smaller than the stroke no longer does, so a 4-wide stroke over 512 small curves flattens to 1,750
  points where it took 10,034. Breaking for callers of `extractPolylines`, `flattenCubicWithArcLen` and
  `flattenQuadraticWithArcLen`: the `maxTurn` option and argument are replaced by `offset`, the distance out from the
  path its outermost edge sits.
- dc6f83a: `tessellate` measures a rect reaching past `ORIGIN_THRESHOLD` (2^14) from an origin, as it already did for a polygon that carries one, so a rect drawn far from 0 keeps the fractions of its corners. The mesh's `origin` says where; a rect near 0 has none, as before.
- 97d889f: A `TrackRun` has `toShape(g)`, the fraction along its underlying shape that reading fraction `g` falls at. This adds a required member to the `TrackRun` interface, so an object built by hand to satisfy it needs one too. `Jog` reads left to right in a right-to-left locale as well, curved or straight, as playback controls do; its caption takes its own text's direction.
- 9adc0cd: `transformPath` now gives a polygon that lands past `ORIGIN_THRESHOLD` (2^14) with no origin one of its own by default, so resizing a path, `pathInWorld`, and an SVG element's own skew or scale baked in on import keep their fractions far from 0. A rect it promotes to a polygon under rotation is measured from an origin too. Pass `{ autoOrigin: false }` for the old float32-only result. A caller that read a far-out result's `coords` without its `origin` now has to read through `worldCoords`.
- 24e03ff: A puppet warp that folds solves faster, with the same result. Each round of the injective pass reads the
  Jacobians inline, solves both coordinates against the edge system in one pass over its factor, and finds
  the nearest flattening without allocating per triangle.
- b43c94c: A puppet warp that folds untangles in fewer rounds. The injective pass now steps along a limited-memory
  BFGS direction built over the same edge system, and stops after two settled rounds in a row instead of
  one. The squashed disc in the fold tests takes 17 rounds where it took 28, and the bar pushed into an S
  45 where it took 51, each ending at a lower untangling energy than before. Time per solve: the disc
  went from 5.0 ms to 4.1 ms; the bar from 6.2 ms to 6.7 ms, since each round costs more.
- dfdc8a6: A puppet warp that folds spends fewer rounds polishing once nothing is turned over. Past that point the
  injective pass scales each step to the curvature the last one saw, so a step now runs its full length
  where the line search used to halve nearly every one, and it stops once a round takes off less than 0.3%
  of the energy above a rigid motion, where it compared against the whole energy. The bar pushed into an S
  takes 34 rounds where it took 41; the squashed disc takes 19 where it took 18. Its result moves slightly,
  so a refit of the warped outline can land on a different number of anchors.
- e23101b: A puppet warp that folds untangles in fewer rounds when its bend is long. The injective pass shrinks its
  softening at least 20% a round while some triangle is turned over, and at least 5% once none is, where it
  shrank 10% throughout. The bar pushed into an S takes 41 rounds where it took 45; the squashed disc takes
  18 where it took 17. Its result moves slightly, so a refit of the warped outline can land on a different
  number of anchors.

## 1.13.0

### Patch Changes

- 7e5f9e3: A curved `Bar` scrolls smoothly. An item sliding off either end of its run now carries on along the curve, round the arc's circle rather than straight out along the end, and fades by how much of it is still on the run, instead of dimming to 40% and then vanishing. Wheel and focus moves glide to where they send the run over about 60 ms; a drag still follows the pointer, and a reader who prefers reduced motion gets every move at once. The chevrons that mark more past an end sit 10 px out past it, clear of the item fading there.
  
  `Along`'s `arc` can be given by where its middle faces and how far it reaches: `{ at: 0, span: '120deg' }`, or `{ at: 0, span: '180px' }`, which keeps the arc 180 px long however large its box grows. `spanDegrees` and the `ArcSpan`, `ArcEnds`, `ArcAround` and `AlongArcPlace` types are exported beside it.
  
  In geom, a track shape's `at(f, { open: true })` carries a station past 0 and 1 along the shape itself — a line and an open path straight on, an arc and an ellipse round themselves, a closed path round its contour — and `runStationAt` and `placeAlongRun` take `past: 'follow'` to lay places that way. `placeAlongRun`'s `past: 'hold'` now follows the shape with an item part past an end, where it used to carry it on straight, before holding it at the end once it is wholly past.
- c7516cd: `Jog` follows a curve. Inside an `Along`, or given a curved `shape`, its step and play buttons, readout and caption lie along the shape in reading order, each tipped to it, and the scrubber bends along the stretch of the run they leave between them, keeping at least 80 px. Without a scrubber the controls sit where the `Along`'s `align`, or Jog's own `align`, puts them. On a straight line it is the row it always was.
  
  In geom, `trackSlice(shape, from, to)` cuts a stretch of a track shape out as a shape of its own, running the same way: an arc stays an arc and an ellipse an ellipse, so `trackShapeD` still draws it with true arcs.
- 8c39126: Picks consult a BVH index kept beside the scene, so a marquee, a lasso or a click visits the nodes near the query instead of every node. `@weasel-js/geom` adds the tree. Three contracts tighten for the index to be sound. `NodeInk.outset` must not depend on the view scale: screen-space reach goes in `outsetPx`. In kernel3d, `world.bounds` must be a function of the node alone. Two picks change behavior: marquee and lasso now test a derived node at its derived path, and the point pick now tests a node carrying an override `path` against that path, which is what the renderer paints, instead of its pose box.
- 769eef8: `SwatchGrid` and `SwatchStrip` follow a curve. Inside an `Along`, or given a curved `shape`, each row of swatches lies on a ring of its own, every next row one row further in toward the curve's center, so a palette reads like a color wheel's rim. `SwatchStrip` puts the recent colors on the outer rings and the palette on the rings inside them, each section's heading — or the palette picker, when there is more than one palette — first on its section's first ring. Each arrow key moves to the swatch beside the focused one, along its ring or on the next ring in or out, that lies the arrow's way on screen, so Down goes down on a bottom arc as on a top one. A ring too long for its arc scrolls along itself, as a curved `Bar` does; where the curve bends too tight for another ring to keep its swatches apart, the rest of that palette's rows share its last ring. Outside a curve both render as before. Both take `shape` and `align` props, as `Bar` does.
  
  In geom, `shiftTrack(shape, shift)` is the track that lies a fixed distance along a shape's normal from it, addressed by its own length, or null where that distance passes a center of curvature and the track would fold; `bendSide(shape)` says which side of its normal a shape bends toward.
- 4c113da: Items along a curved `Bar` or `Slider` no longer read upside down at the ends of an arc across 3 or 9 o'clock. A run still picks its side from its middle. A bar item, stop label or readout whose spot would tip it past 90° turns a half turn about its own center there, keeping its place in the run and its side of the band. Ticks, thumbs and the chevrons that mark more past an end keep the run's direction.
  
  In geom, a `TrackPlace` carries `turned`, true where its up points down the screen: where an item that should read upright takes that half turn.

## 1.13.0-rc.0

### Patch Changes

- 7e5f9e3: A curved `Bar` scrolls smoothly. An item sliding off either end of its run now carries on along the curve, round the arc's circle rather than straight out along the end, and fades by how much of it is still on the run, instead of dimming to 40% and then vanishing. Wheel and focus moves glide to where they send the run over about 60 ms; a drag still follows the pointer, and a reader who prefers reduced motion gets every move at once. The chevrons that mark more past an end sit 10 px out past it, clear of the item fading there.
  
  `Along`'s `arc` can be given by where its middle faces and how far it reaches: `{ at: 0, span: '120deg' }`, or `{ at: 0, span: '180px' }`, which keeps the arc 180 px long however large its box grows. `spanDegrees` and the `ArcSpan`, `ArcEnds`, `ArcAround` and `AlongArcPlace` types are exported beside it.
  
  In geom, a track shape's `at(f, { open: true })` carries a station past 0 and 1 along the shape itself — a line and an open path straight on, an arc and an ellipse round themselves, a closed path round its contour — and `runStationAt` and `placeAlongRun` take `past: 'follow'` to lay places that way. `placeAlongRun`'s `past: 'hold'` now follows the shape with an item part past an end, where it used to carry it on straight, before holding it at the end once it is wholly past.
- c7516cd: `Jog` follows a curve. Inside an `Along`, or given a curved `shape`, its step and play buttons, readout and caption lie along the shape in reading order, each tipped to it, and the scrubber bends along the stretch of the run they leave between them, keeping at least 80 px. Without a scrubber the controls sit where the `Along`'s `align`, or Jog's own `align`, puts them. On a straight line it is the row it always was.
  
  In geom, `trackSlice(shape, from, to)` cuts a stretch of a track shape out as a shape of its own, running the same way: an arc stays an arc and an ellipse an ellipse, so `trackShapeD` still draws it with true arcs.
- 8c39126: Picks consult a BVH index kept beside the scene, so a marquee, a lasso or a click visits the nodes near the query instead of every node. `@weasel-js/geom` adds the tree. Three contracts tighten for the index to be sound. `NodeInk.outset` must not depend on the view scale: screen-space reach goes in `outsetPx`. In kernel3d, `world.bounds` must be a function of the node alone. Two picks change behavior: marquee and lasso now test a derived node at its derived path, and the point pick now tests a node carrying an override `path` against that path, which is what the renderer paints, instead of its pose box.
- 769eef8: `SwatchGrid` and `SwatchStrip` follow a curve. Inside an `Along`, or given a curved `shape`, each row of swatches lies on a ring of its own, every next row one row further in toward the curve's center, so a palette reads like a color wheel's rim. `SwatchStrip` puts the recent colors on the outer rings and the palette on the rings inside them, each section's heading — or the palette picker, when there is more than one palette — first on its section's first ring. Each arrow key moves to the swatch beside the focused one, along its ring or on the next ring in or out, that lies the arrow's way on screen, so Down goes down on a bottom arc as on a top one. A ring too long for its arc scrolls along itself, as a curved `Bar` does; where the curve bends too tight for another ring to keep its swatches apart, the rest of that palette's rows share its last ring. Outside a curve both render as before. Both take `shape` and `align` props, as `Bar` does.
  
  In geom, `shiftTrack(shape, shift)` is the track that lies a fixed distance along a shape's normal from it, addressed by its own length, or null where that distance passes a center of curvature and the track would fold; `bendSide(shape)` says which side of its normal a shape bends toward.
- 4c113da: Items along a curved `Bar` or `Slider` no longer read upside down at the ends of an arc across 3 or 9 o'clock. A run still picks its side from its middle. A bar item, stop label or readout whose spot would tip it past 90° turns a half turn about its own center there, keeping its place in the run and its side of the band. Ticks, thumbs and the chevrons that mark more past an end keep the run's direction.
  
  In geom, a `TrackPlace` carries `turned`, true where its up points down the screen: where an item that should read upright takes that half turn.

## 1.12.0

### Patch Changes

- dbd6711: Controls can run along a curve. `@weasel-js/geom` adds track shapes (`lineShape`, `arcShape`), reading runs over them
  (`trackRun`, whose `nearest` can leave the ends open) and their SVG path data (`trackShapeD`). `@weasel-js/ui` adds
  `Along`, which sizes an arc from its box and hands it to the controls inside; `Slider`, `DetentSlider` and `Bar`
  follow it, or a `shape` prop. `TrackCtx` gains a required `shape` field — the value span as a shape — so code that
  builds a `TrackCtx` itself no longer typechecks until it supplies one. `paintGradientTrack` paints straight tracks
  only. A menu opened under a button can ask to open above it (`placeMenuUnder`'s `above`, `MenuOpenRequest.above`).
- 13e597d: Text can follow a path. `@weasel-js/geom` adds a `'path'` track shape (`pathShape`), a `side` override on `trackRun`,
  and `placeAlongRun`, which turns item lengths into places along a run, in `RunOrder` `'reading'` or `'track'`.
  `TrackShape` gains a required `closed` member, so a shape implemented outside geom has to add it.
  `runPlaces` and `runLength` moved there from `@weasel-js/ui`, which re-exports `runPlaces` by name, so its curved rows
  come from geom's placement. `measurePath` takes `keepCorners`. `@weasel-js/text` adds `textClusters`, a line's
  grapheme clusters as outlines with their advances. `@weasel-js/core` adds the `textAlong` path effect; every effect
  takes `hideSources`, effect sources can carry a list of items, curved text is derived again when a font loads, a
  hidden source is edited through its effect, and Delete, Cut and Expand now remove an effect's hidden sources with
  it. A committed in-place text edit is labeled "Edit text" in history.
  `@weasel-js/path-tools` adds Text Along Path (Alt+Shift+X), Release and Set Path. `useTextEdit` in
  `@weasel-js/text-dom` gains `onDraft`.
  
  <!-- bump-approved: minor: maintainer — 1.12.0 release requested 2026-10-22 -->
- 94ebd35: Each lens body in `LensOverlay` carries a zoom slider along the bottom of its rim, stopping at every power of two from
  1× to 64×, the factors the `=` and `-` keys step through. Dragging it sets the factor as those keys do, resizing the
  reticle with it, and a whole drag is one undo entry; a press on it never moves or selects the body. It lies on an arc
  on a round body, on an ellipse on a stretched one, and runs straight on a square. A lens's readouts now sit at the top
  of its interior, clear of the zoom. `@weasel-js/geom` adds `ellipseShape`, an elliptical arc track addressed by
  fraction of its length, which `trackShapeD` draws as true elliptical arcs; with equal radii it is `arcShape`'s arc.
  `TrackShapeKind` gains `'ellipse'`, so an exhaustive switch over it no longer typechecks until it handles one.

## 1.11.1

### Patch Changes

- 4d99526: Constraint links now hold through whole-node transforms, preview through every path-edit drag, and have a gesture that makes them.
  
  - core: `PathEditExtension.finishTransform(ctx: PathTransformFinishCtx)` answers the other nodes a move, resize, rotate, flip, nudge or transform-again changes along with the ones it transforms — align and distribute too — committed in the same history entry; the `editAnchors` dep runs it as `transformOps(ops, label)`, and those actions now declare `editAnchors`. An extension may refuse a transform by answering null.
  - core: `pathEditPreview` finishes each frame itself through the new `finishPathEditFrame`, so bend segment and the path-tools drags preview the node's constraints and linked nodes as they will commit. Breaking: its `current` thunk now answers a `PathEditFrame` (`{ path, origins? }`) instead of a bare path.
  - geom: `PathsEditItem.yields` lets a path the edit left alone give way freely.
  - path-tools: the constraints extension carries linked nodes through whole-node transforms; `constraintLinkConflictsOf(scene, id)` reports the links tying a node that do not hold; `linkAnchorAction` (in `constraintsPreset`) links an anchor Alt-dragged onto another node's anchor (`coincident`) or segment (`onPath`), with `linkTargetAt` and `linkConstraint` beside it.
- 13fc67f: An edge label can be dragged along and beside its edge. `diagramLabelDrag({ scene, selected })`
  returns a layer and a contribution: a drag on a label (`diagram.moveLabel`) stores where it was
  dropped as a fraction along the route (`at`), an offset from the line (`offset`), and
  `dodge: false`, so label placement leaves it there and it keeps its spot when the edge reroutes. A
  click on a label selects its edge, and a double-click edits its text. Locked and hidden labels do
  not drag. With no `commit` the drag writes the scene in one undoable entry; `DiagramView` reports it
  through `onMoveLabel` instead. `diagram.resetLabel` (`RESET_LABEL_ACTION_ID`) puts the selected
  edges' dragged labels back to `LABEL_PLACEMENT`, which the main entry now exports.
  
  Geom adds `PathMeasure.nearest`, the arc length along a path nearest a point.
  
  All of it is additive. weaselchart adds label dragging and Format › Connector › Reset label.
- 50da815: The flat math decides "these two directions are one" the same way everywhere. `flatDim`,
  `closestOnFlat` and `intersectFlats` used to count two directions as distinct down to 1e-9 rad
  apart, while the solve behind `closestBetweenFlats` called them parallel below 1e-6 rad; the solve
  also judged a column against the longest one rather than its own length, so a short segment
  direction in a snap candidate's span could be dropped at a much wider angle. Both now treat
  directions under 1e-6 rad apart as one, measured against each direction's own length.
- 0f455dc: `trianglesToPath` unions a mesh by its outline instead of by its triangles. Edges that two
  triangles share in opposite directions cancel, and what is left is swept once under the nonzero
  rule, so the sweep no longer splits every interior edge at every other edge crossing it. A stroke
  whose ribbon overlaps itself all along — `strokeToPath` on 300 tall, narrow humps — used to make
  polygon-clipping give up ("Infinite loop when passing sweep line over endpoints"); it now
  outlines, and shorter ones of the same shape take about a third of the time they did.
- 15efc86: `trianglesToPath` joins a vertex lying on another triangle's edge into that edge before the union, so a mesh whose float32 vertices sit a hair off their neighbors' edges no longer leaves cracks. A stroke ribbon puts a join's pivot on its segments' ends, so `strokeToPath` and `offsetPath` answered hairline slivers beside every curve: `offsetPath` of a square with a round corner, grown by 10, gave six subpaths instead of one, and grown by the corner's radius it ran a spike into the interior. A 2,000-point zigzag stroked 6 wide, which made polygon-clipping throw ("Unable to find segment"), now outlines too.
- 07b686c: `puppetMap` is smooth across its mesh: points between the solved vertices are placed by a Clough–Tocher interpolant instead of each triangle's affine map, so a puppet-warped outline bends without the small corners it used to pick up where it crossed from one triangle to the next. Pins still land exactly where they are dragged, pins that have not moved leave the shape exactly where it is, and a point off the shape is carried on in a straight line from the outline. Every puppet-warped shape redraws slightly differently.
- 041bc38: `simplifyPath` and `warpPath` hold their refitted curves within the tolerance everywhere, not
  only at the points they sample from the original. A refit used to check only that those samples
  lay near the fitted cubic, and a straight segment is sampled at most eight times, so a cubic
  fitted across a turn and the start of a long flat could bulge between samples: 0.29 off at
  tolerance 0.1 on a rounded corner `offsetPath` grows. Each fitted cubic is now also checked
  against the run it replaces, and split where it strays.
- 2b267d5: Snap pipeline follow-ups.
  
  - kernel3d's `createSnap` takes `kitSettings` and reads its reach from `targets.snapPx` there, as a canvas does (`reachPx` still overrides it).
  - Two snap sources sharing an id now throw, on a canvas when a gesture begins and in kernel3d's `createSnap`, where before the later one silently replaced the earlier: a `<SceneCanvas snap>` source and a preset's alignment source were the likely pair, and the page box went with it. A source still replaces one of the canvas's defaults (`'rotation'`, `'path-snap'`) by taking its id. Core exports the check as `assertSnapSourceIds`.
  - The symmetry axis knob and a repeat's step handle turn through a `rotate` session on the `snap` dep: they now snap to quarter turns and other nodes' angles without Shift, Shift keeps the 15° steps, Ctrl suspends snapping, and the angle readout draws. Breaking: `handleChange` takes a `SymmetryHandleSnap` (`{ point, angle }`, new export) in place of its `stepped` flag and point function. Without a `snap` dep the handles do not snap, Shift included.
  - `resolveSnap` keeps every required candidate past `poolSize`, so Shift's steps can no longer be crowded out by 24 nearer targets, and drops a candidate with a non-finite locus direction instead of treating its line as a point.
  - A move begins its snap session once the drag passes its threshold, so a click on a selected body reads nothing for snapping, and its `geometry` probe is placed within the canvas's reach rather than a fixed 8px.
- 8f2c044: `resolveSnap` no longer lists a candidate in `members` when the other members already pin the same move — a line taken before a point on it now reports only the point. Such a candidate still appears in `satisfied`, and it no longer breaks a tie between two equally near combinations on its order.
- 71d4416: Synthetic-bold text reaches the outline tier. Past the outline threshold, a glyph faked bold from a
  lighter face used to stay on the distance field; it is now drawn as geometry, its outline grown by
  the distance the field's threshold shift moves the edge, so it is as heavy on either side of the
  threshold. A stroked synthetic-bold run, which stayed on the atlas unstroked, is now stroked. A
  grown glyph's `LaidOutOutlineGlyph.d` holds the grown outline, and its `key` names the growth.
  
  `@weasel-js/geom` gains `pathToD`, the inverse of `pathFromD`, also exported from `@weasel-js/core`.
  `@weasel-js/svg`'s `serializePathD` is now that function.
- cee04b9: A stroke on synthetic-bold text traces only the glyph's edge. The grown outline overlapped itself where grown parts met and looped at some inside corners, which a fill hides and a stroke drew as stray lines inside the glyph. New in geom: `mergeRegion`, which redraws a nonzero region as its outline alone, cutting contours where they cross and keeping only the pieces with fill on one side, curves kept as curves.
- e1eeb08: Speed up the crossing check every nonzero fill runs before triangulating: it reads the flattened
  coordinates without building an edge graph and sorts with a native numeric sort, which takes a
  64-curve fill from 0.21 ms back to 0.18 ms. The turn bound a thick stroke's flattening applies
  stops at the first control-polygon leg that exceeds it. Neither changes a mesh's vertices.

## 1.11.0

### Patch Changes

- 60d8e39: `@weasel-js/path-tools` adds three presets, each also in `pathTools`:
  
  - `anchorSelectionPreset` selects anchors along the path in path edit. `growAnchorSelection` (`]`) adds each selected anchor's neighbors in its subpath and `shrinkAnchorSelection` (`[`) drops the anchors at the ends of each selected run, wrapping round a closed subpath. `selectEveryNthAnchor` (Alt+N) selects every `params.n`th anchor counting from the first selected one; `selectCornerAnchors` (Alt+C), `selectSmoothAnchors` (Alt+M), and `invertAnchorSelection` (Alt+I) select by anchor kind and by complement. They are in the `ANCHOR_SELECTION_GROUP` group, change only the selection, and push no undo step.
  - `resamplePreset` brings `resamplePath`, an ongoing path command: it spreads each selected path's anchors evenly along it by arc length, to `params.count` anchors or at `params.spacing`, holds corner anchors fixed unless `params.keepCorners` is false, and refits the curves through the new anchors within `params.tolerance`, halving any piece that cannot follow the original that closely. It previews on `begin` and every update, and commits one undo step.
  - `addExtremesPreset` brings `addExtremeAnchors` (Alt+X), which splits curved segments at their x and y extremes without moving the shape: the segments whose two ends are selected, or the whole path while no anchor is. It is in the `anchors` group.
  
  `ActionParamSchema` types the params of `selectEveryNthAnchor` and `resamplePath`.
  
  Core exports `livePathEdit`, the builder behind `simplifyPath` and `offsetPath`, for a path command driven live by its params. A live path command now recomputes when any param changes, not only its main number, and reads params a tuning supplies as a thunk.
  
  `@weasel-js/geom` adds `resamplePath`, `addExtremaAnchors`, `segmentExtremaTs`, `cubicAxisExtremaTs`, and the selection walks `growAnchorSelection`, `shrinkAnchorSelection`, `everyNthAnchor`, `anchorsWhere`, `cornerAnchors`, `smoothAnchors`, and `invertAnchorSelection`.
- ed0e096: Path edit can show balance lines: one per curved segment, from the tip of its first handle to the tip of its second, with a grip at the middle. Dragging a grip (`balanceHandles`) scales both handles together, each along its own direction, so the segment fills out or flattens without either end turning; double-clicking it (`equalizeHandles`) gives the two handles the same proportion of the way to the corner their lines meet at. Under a `pathSymmetry` dep the grip drag carries every image of both handles with it, as an anchor or handle drag does. The grip drag keeps every handle's angle, and a length lock in force for handle drags, from `handleLock.length` or Mod, holds it still. The lines and grips show, and the grips hit-test as `balance:N` affordances, while chrome-caps shows the new `path-edit.balance` id (`PATH_BALANCE_CHROME_ID`), which is off by default. Their look comes from the `<SceneCanvas>` layer slot `layers.pathEditingOverlay`'s new `balance` option. Both actions are in the standard actions and the `paths` feature preset. Additive.
  
  `@weasel-js/routing` adds `isBalanceGrip`, and `isPathEditPart` now matches a balance grip too, so `move` turns a press on one down. `@weasel-js/geom` adds the geometry: `handleBalances`, `scaleSegmentHandles`, `balanceFactorToward`, and `equalizeSegmentHandles`.
- 5338358: Bridge: `bridgePaths` ("Bridge", Mod+Shift+J) joins the nearest open ends of two selected paths with a curve that leaves each end along the direction its path was heading, each new handle `params.tension` times the gap long (default `DEFAULT_BRIDGE_TENSION`, 0.4; `0` is the straight segment Join makes). The two paths become one, the first selected keeping its style, as one undo step; with one path selected, Bridge closes it. In path edit, `bridgeAnchors` ("Bridge anchors", Mod+Shift+J) does the same for the two selected end anchors. Both are in the standard actions and the `paths` feature preset, and their `tension` param types through `ActionParamSchema`, so `<SceneCanvas tune>` reaches it. Underneath, `joinSubpathEnds` and `joinAnchorsAt` in `@weasel-js/geom` take an optional `JoinOptions` with that `tension`. Additive.
- 6072e93: A path constraint conflict names every constraint it needs, not only the one left failing. Fixing both ends of an edge and then asking for it vertical reports all three, so the fix — drop either pin, or the new constraint — is on screen.
  
  `@weasel-js/geom` gains `conflictingConstraints(points, constraints, opts?)`: for each group of constraints sharing anchors that cannot all hold, a smallest subset that still cannot, found by dropping each member in turn and keeping it out when the rest still fail. Later constraints in the list are kept over earlier ones that conflict the same way, so the one just added stays in the set. A constraint that cannot apply at all is named on its own.
  
  In `@weasel-js/path-tools`, `constraintConflictsOf` and the overlay's conflict color cover the whole set, and `setConstraints` answers it — empty when every constraint holds, null when the dep cannot store — where it answered a boolean. This changes `setConstraints`' return type.
- 53ba41a: Path constraints can tie nodes together. A constraint link is a scene node: its `dependsOn` names the nodes it ties, and its `data.constraintLink` holds one path constraint whose anchors are numbered over theirs one after another. Being a node, it is saved and undone with the scene, and deleting a node it ties deletes it. Additive, except where noted below.
  
  `@weasel-js/geom` gains `constrainPathsEdit(items, links)`: an edit of several paths finished in one solve, each path's own constraints and each link renumbered through the edit, and the paths the edit left alone held unless nothing else can give way. `constrainPathEdit` is now its one-path case. A solve takes a frame per constraint (`axisAngles`), so paths drawn in different frames solve together. A dragged anchor held on a segment now starts from the nearest point on it and stays there while the rest give way, where before it slid by moving more freely than everything else, which let it drift off the pointer to satisfy unrelated constraints.
  
  In `@weasel-js/core`, a path-edit extension's `finishEdit` gets a fourth argument, a `PathEditFinishCtx` that reads other nodes, their paths and their dependents, and may answer `others`: nodes it changes along with the edited one, each with a new path, data, or `remove`. They are committed in the same history entry, and the anchor drag previews them. The `editAnchors` dep's `finishEdit` now answers `{ path, others }` where it answered the path. This changes its return type.
  
  In `@weasel-js/path-tools`, `constraintLinkNode` makes a link node and `constraintLinkOf` reads one. The constraints extension solves every node links reach from the edited one: an anchor held on another node's segment slides along it when dragged, and follows the segment when that node is edited. Link nodes draw nothing and take no clicks.
- 7162a7a: Corner shape: any corner anchor of a path takes a CSS `corner-shape`, and its radius can be changed later. Additive: `PolygonPath` gains `corners`, an optional `CornerSpec` (`{ shape, radius }`) per flat anchor index, where `shape` is one of the six `corner-shape` keywords (`square`, `squircle`, `round`, `bevel`, `scoop`, `notch`) or a finite `superellipse()` parameter, and `radius` is how far along each edge the cut starts. Following CSS Borders 4, every keyword is a point on one parameter, k: `square` is ∞, `squircle` 2, `round` 1, `bevel` 0, `scoop` -1, `notch` -∞. `cornerShapePieces(k, frame)` draws a corner for any k as the quarter superellipse `|u|^n + |v|^n = 1`, `n = 2^|k|`, spanned from the corner's center for k > 0 and from the outer corner for k < 0, fitted with cubics within `CORNER_FIT_TOLERANCE` of the setback and exact at k = 0, ±1, and ±∞. The command stream keeps the bare anchors, and `resolveCorners` expands the specs into plain geometry, each cut clamped so that the two cuts on a segment never overlap; `resolveCornersWithSources` also answers which source anchor each expanded anchor came from, and `remapPerAnchor` carries a per-anchor array across, so the renderer draws `vertexColors` on a cornered path with every point of a cut in its corner's color. Every reader of a path's geometry calls it first: tessellation, `extractPolylines`, the hit tests, `boundsOfPath`, `pathDistanceToPoint`, the booleans, `offsetPath`, the renderer's path draw, and `serializePathD`, which `@weasel-js/svg` now exports. A spec rides on its anchor through `pathToAnchors` / `anchorsToPath` (`PenAnchor.corner`), so anchor inserts and deletes keep it in place, and `transformPath` scales radii with the geometry. Also new: `cornerFrames` and `cornerFrameAt` (where each corner anchor can be cut, and how far), `withCorner`, `cornerAt`, `cornerSpecAt`, `cornerShapeK`, `cornerKeywordOf`, `isCornerShape`, `nextCornerShape`, and `CORNER_KEYWORDS`.
  
  `@weasel-js/path-tools` adds `cornerShapePreset` (and `createCornerShapePreset(style)`), which edits corners in path edit. Each corner anchor shows a widget just inside it, a small tile cut in the corner's shape, drawn and pressed as `corner:N` (matched by routing's new `isCornerWidget`) while chrome-caps shows `path-edit.corners`, which is on by default. A drag on one (`editCornerAction`) sets the corner's radius live and commits one undo step; pressing the widget of a selected anchor sets every selected corner. `cycleCornerShapeAction`, in the `anchors` group, steps the selected corners through the keywords, and `setCornersAction` sets their shape or radius from its `shape` and `radius` params, typed for `<SceneCanvas tune>`. `CORNER_CONTROLS`, `cornerControlsState`, `cornerControlsParams`, and the `useCornerControls` hook are a prefs-form panel over the selected corners: the keywords, a curvature slider from -4 to 4, and the radius, mixed where the corners differ.
  
  A path-edit extension's part (`PathEditPart`) can carry its own `hitRadiusPx` and a `standoff`, a screen-pixel push along a world-space normal, so it keeps its distance from the path at any zoom.
  
  A `PathEditHost` can own the anchor selection too, through optional `selectedAnchors` and `setSelectedAnchors`, so an app seeds which anchors start selected and shows what is selected. Giving a sharp corner a shape, through `setCorners` or `cycleCornerShape`, also gives it a radius: the call's own, or a quarter of the room the corner has.
- 765cd31: Path edit can show a curvature comb: teeth standing out of each curved segment along its normal, each as long as the curvature where it stands, with a line through their tips. It draws from the same in-flight path as the anchors, so it follows anchor and handle drags. It shows while chrome-caps shows the new `path-edit.comb` id, which is off by default; `editingAnchors`, now exported, is the usual rule to turn it on with. Its scale, teeth per segment, and color come from the `<SceneCanvas>` layer slot `layers.pathEditingOverlay`, which also takes the overlay's `style`. A `null` or a layer of your own in that slot now replaces the overlay, as it does for `selectionOverlay`.
  
  `@weasel-js/geom` adds the geometry underneath: `cubicCurvatureAt`, `cubicDerivativeAt`, and `curvatureComb` over an anchor set. `combTeeth` stands a comb on any `CurvatureSource`, a curve read as point, tangent, and curvature over t; `cubicCurvatureSource` makes one from a cubic, and `curvatureSourceOf` in `@weasel-js/geom/curves` makes one from any curve representation. The cubic and Spiro representations' `curvatureAt` now read `cubicCurvatureAt`.
- 8374354: `pathFacePieces` and `pathDividePieces` trace the arrangement of the paths' outlines once instead of clipping one region per subset of the paths, so the Shape builder stays quick with a dozen or more paths selected: sixteen overlapping circles cut into 241 faces in about 20 ms, where eight took two seconds before. The faces are the same. A region's parts now come left to right rather than in the order the clipper gave them, and `pathDividePieces` no longer warns against more than about eight inputs.
- 5adbb76: The `harmonizeAnchors` action makes smooth anchors curvature-continuous by changing only their handle lengths, along the directions the handles already have, keeping the product of each anchor's two lengths: the selected anchors, or every smooth anchor of the path while none is selected. Corners, open ends, and anchors the curve inflects through are left alone. It is labeled "Harmonize curvature", has no key of its own, and is in the standard actions, the `paths` preset, and the `anchors` group beside `retractHandles` and `makeHandlesSymmetric`, with the icon `core:harmonize`.
  
  `@weasel-js/geom` adds the edit underneath: `harmonizeAnchors(set, flatIndexes?)`.
- ebb8804: Booleans, Trim segment, Cut at crossings, and Offset path keep corner specs. Each works on what a path draws, its corners cut and spanned, and then folds every corner it left whole back into its anchor and spec, so the corner stays editable as a corner; a corner the operation cut into or moved stays as plain geometry. `keepCorners` and `restoreCorners` are the shared step, `cornerTraces` and `cornerCuts` say what each corner draws.
  
  Booleans used to ignore corner specs entirely and work on the sharp anchors. They now work on the rounded shape.
  
  Offset path keeps a corner where its offset is the same corner again, moved to where the offset edges meet and resized about the same center (`offsetCornerTraces`): a round corner at a right angle grows its radius by the distance. A corner whose offset is no longer its shape stays as plain geometry. At distance zero every corner is kept.
  
  `simplifyPath` no longer throws on a subpath with two coincident anchors.
- fb75358: Lengthen: in path edit, turn on the Lengthen path-edit tool and drag an open path's end anchor outward to grow the path from that end, or inward to shorten it along itself. It grows straight along the end tangent, or along a circular arc with the curvature the end has, meeting the path smoothly. The `lengthenPath` action's `mode` param (`'tangent'` or `'curvature'`, typed for `<SceneCanvas tune>`) sets which a plain drag does, and Shift, read on every move, picks the other. A straight end segment grows in place; a curved one is continued with a new segment, one per quarter turn of arc. Each drag is one undo step, "Lengthen path" or "Shorten path". `lengthenPreset` in `@weasel-js/path-tools` registers the action and its toggle, `pathEditTool.lengthen` (`lengthenToolAction`, drawn with `path-tools:lengthen`); `pathTools` includes it.
  
  `lengthenPathEnd(set, end, distance, mode)` (`@weasel-js/geom`) is the edit underneath, with a negative `distance` shortening. `openEndAt` names the open end an anchor is, `pathEndFrame` gives an end's point, outward tangent, and signed curvature, `lengthToward` turns a pointer position into a distance, and `pathEndAnchorIndex` finds the end anchor again after an edit. `lengthenOpenEnd`, which Extend to next path uses, is now `lengthenPathEnd` in tangent mode, so both tools grow a curved end by the same rule.
  
  While a path-edit tool is on, path edit's anchors and handles no longer show their own hover cursor, so the tool's action shows its own.
- 7cbedd8: `tessellate` fills a nonzero path whose outlines cross. A self-crossing outline used to go straight to earcut, which assumes it does not cross, so a figure eight lost the lobe wound the other way; outlines crossing each other lost regions or covered the overlap twice, which doubled a translucent fill. Such a path is now cut at its crossings and rebuilt as the boundary of what it fills before triangulating. Paths whose outlines do not cross triangulate as before.
- c17c978: `tessellate` covers a nonzero path once where its outlines nest without crossing. A ring inside another ring wound the same way was triangulated as a second shape, so the region they share was covered twice and a translucent fill drew darker there. An opposite-wound ring inside a hole, which nonzero fills, was left empty, and a counter listed before the outline around it was filled. Rings are now grouped by the winding inside each one, and a path that winds twice anywhere is rebuilt as the boundary of its fill before triangulating. Glyph outlines, whose counters wind opposite to the outline around them, triangulate as before and at the same cost.
- a4c99c1: An `onPath` path constraint holds an anchor on a segment of its own path, `{ kind: 'onPath', anchor, segment: [a, b] }`, anywhere along it. Additive.
  
  Each one gives the solve a parameter of its own, the place along the segment, started at the point nearest the anchor and kept between the segment's ends. A dragged anchor held on a segment slides along it rather than pulling the segment after it, and stops at its ends. An edit that splits or breaks the segment drops the constraint, as one that deletes a named anchor does. `segmentBetween(path, a, b)` answers the segment joining two anchors, in the order the path runs it.
  
  In `@weasel-js/path-tools`, `constrainAnchors` with kind `onPath` reads three selected anchors: the first held on the segment the other two end. The overlay marks it with a dot on a line.
- c53b0ae: `openPathEnds`, `openEndRay`, `extendToMeet` and `lengthenOpenEnd` now number an
  `OpenPathEnd`'s subpath the way the path's anchor set does, a bare `M` included,
  as `lengthenPathEnd` and `openEndAt` already did. On a path holding an empty
  subpath, Extend to next path used to extend a different end from the one picked.
- c4840ed: Geometric constraints on a path's anchors that hold while it is edited. Additive throughout.
  
  `@weasel-js/geom` gains `PathConstraint` — fixed, horizontal, vertical, parallel, perpendicular, equal length, length, and coincident, each naming anchors by flat index — and a damped Gauss-Newton solver for them. `solveConstraints` moves points the least that makes a list hold, with held points giving way last and fixed ones put back where they were; `solvePathConstraints` does the same over a path's anchors, carrying each anchor's handles with it. `constrainPathEdit` finishes an edit of a constrained path: it renumbers the constraints through the edit's point origins, holds the anchors the edit moved, and leaves out of the solve, and reports, any constraint that already failed before the edit. `unsatisfiedConstraints` says which of a list do not hold.
  
  In `@weasel-js/core`, a node's `data.constraints` holds through every path edit: the `editAnchors` dep's `editOps` solves and renumbers them before storing the path, an edit they cannot survive commits nothing, and the anchor drag calls the dep's new `constrainEdit` each frame so the preview is what the commit stores. `setConstraints` on the dep replaces a node's list in one history entry, moving the path to satisfy it and answering which constraints conflict; a conflicting one is kept, left out of later solves, and drawn as a conflict. The path-edit overlay marks each constraint beside the geometry (`getConstraints` and two colors in `PathEditingOverlayStyle`). The `paths` feature registers `constrainAnchors` (params `{ kind, length? }`, read from the selected anchors in selection order) and `unconstrainAnchors` (params `{ kind? }`), with no default bindings. Clicking a constraint's mark selects it (`selectedConstraint` on the dep, kept by the path-edit state beside the anchor selection, which it excludes), and `deleteConstraint`, on Delete and Backspace, removes it. A solve that holds only by collapsing a named segment to a point is a conflict, not a solution. Resize, rotate and flip carry the list unchanged; `constraintConflictsOf(node)` names what a transform broke, such as a set length under a scale. The whole-path commands — Simplify, Offset, Trim segment, Extend to next path, Join, Bridge, and Snip — drop `data.constraints`, as they drop a skin, since they rebuild the anchors with nothing to renumber the list through.
- 616a4b2: Path edit's handle drags gain a length lock beside the angle lock. Mod (Cmd or Ctrl) held while dragging a control handle keeps its length and changes only its angle, as Shift keeps its angle and changes only its length; both together freeze it. The lock in force draws what it holds the handle to — the line, or the circle round the anchor — as a `polyline` overlay of the new `lock` role.
  
  Two toggle actions, `handleLock.angle` and `handleLock.length` (group `anchors`, no default binding, in the `paths` preset), hold a lock for every handle drag without a modifier. They set `handleLocks` on the `editAnchors` dep, which `EditAnchorsDep` gains with `setHandleLocks`, so a bar, the command palette, and `<SceneCanvas tune>` reach one value: `editAnchors`'s new `handleLock: 'angle' | 'length'` param (`EditAnchorsParams`) is where the locks start until a toggle is pressed.
  
  `@weasel-js/geom` adds `handleAtItsLength`, the length-holding counterpart of `handleAlongItsAngle`.
- 0677769: Path edit gains soft selection and handle snapping, each a preset in `@weasel-js/path-tools` that nothing turns on by default, `pathTools` included.
  
  - **Soft selection** (`createSoftSelectionPreset(() => ({ radiusPx, falloff, onRadius }))`, its options read as each anchor drag starts; null leaves the drag hard). Dragging anchors also moves the anchors near them, each by a weight falling from 1 to 0 over the radius, which is measured along the path in screen pixels. The falloff is `'smooth'`, `'linear'` or `'sharp'`. The reach is drawn as a band while the drag lasts, and the wheel scrubs the radius mid-drag, reporting each new value to `onRadius`. Under a `pathSymmetry` dep a soft drag moves no symmetric images.
  - **Handle snapping** (`handleSnapPreset`, or `createHandleSnapPreset({ stepDeg, reachDeg, opposite })`, or a thunk of them read on every move). A dragged control handle's angle snaps to multiples of the step (45° by default) and to the line through the anchor's other handle, within the reach (6° by default), keeping its length. The line it snapped to is drawn. A held angle lock wins over the snap; a held length lock keeps the length while the angle snaps.
  
  Both reach the drag through a new member of core's `PathEditExtension`: `drag(start)`, asked as an anchor or handle drag starts, returns the extension's share of it (`PathEditDrag`) — anchors that follow an anchor drag and the share of its delta each moves by (`weights`), where a dragged handle goes after the locks (`handle`), a claim on the wheel mid-drag (`wheel`), and overlays drawn while the drag lasts (`overlays`). `PathEditDragStart` and `PathEditHandleMove` describe what it reads.
  
  `@weasel-js/geom` adds the geometry: `measureAnchorPath`, `softSelectionWeights`, `softSelectionBand` and `softFalloff` for soft selection.
- 974682d: Three live path effects: a blend between two shapes, a shape bent along a path, and copies of a shape along a path. Each is one scene node whose `dependsOn` names its sources and whose path and pose both derive from them, so editing a source — moving it, or dragging its anchors — updates the effect, and it saves and loads under the registry key `kit:pathEffect`. A scene holds path effects when it registers them — `createScene({ registry: withPathEffectsRegistry() })` — since reading a source's outline needs the painters; without that the actions are disabled. `pathEffectNode(effect, sources, layer, PATH_EFFECT_DERIVATIONS)` makes one; `data.pathEffect` holds its settings. Dragging an effect drags its sources; resizing or turning it resizes or turns them, as `shapeSources` now reaches through any node whose pose derives from named dependencies, not only a container's children.
  
  The actions are in the standard set and the `paths` preset, in the `pathEffects` group (`PATH_EFFECTS_GROUP`): `blend` (Alt+Shift+B) over the first two selected shapes, `bendAlong` (Alt+Shift+W) and `repeatAlong` (Alt+Shift+R) laying the first selected shape along the second, `editPathEffect` changing an effect's settings as one coalescing undo step, and `expandPathEffect` (Alt+Shift+E, "Expand to Paths") replacing an effect with the ordinary paths it shows. `ActionParamSchema` types their params for `<SceneCanvas tune>`.
  
  A blend matches anchors contour to contour, splitting the shape with fewer at its longest segments until the counts agree, and picks the second shape's start point and direction to keep matched anchors closest; `startOffset` and `reverse` override that. Fill and stroke mix through OKLab, and a turned source turns its neighbors rather than squashing them.
  
  A `derivePath` can now paint in several parts, each in its own fill and stroke: return `pathFromParts(parts)`, and the `kit:derived` painter draws each part as itself while picking and bounds see one path.
  
  `@weasel-js/routing` adds `BROWSER_RESERVED_CHORDS` and `browserReservedChord(spec)`: the key chords a major browser or desktop takes before the page does. The new bindings stay clear of them.
  
  `@weasel-js/geom` adds the geometry: `prepareBlend` and `blendPaths`, `bendAlongPath` (refit to a tolerance, corners kept), `stationsAlongPath` and `repeatAlongPath`, `measurePath` (arc length measured once, with an optional smoothed heading, which `pointAlongPath` now uses), and `pathToCubicContours` / `cubicContoursToPath`. `@weasel-js/paint` adds `lerpPaint`, `lerpFill` and `lerpStroke`.
- 7afe8cd: Geometric snapping onto paths. `pathSnapSource()` offers the geometry of every node on a visible, non-annotation layer as snap targets: its drawn outline (`nodeOutline`) and, for a painter marked `snapsToBox` (text and images), its pose box and the box's center. The targets are anchors and corners, box centers, where two strokes cross, the tangent and perpendicular points from where the line being drawn starts, segment midpoints, curve extremes and quadrant points, and the nearest point on a stroke. `kinds` turns each kind on or off and `only` names the ones offered. An anchor drag also snaps to its own path's other anchors and segments, leaving out the segments it moves. The snapped point is drawn with a glyph and its kind's name (`pathSnapGlyph`, `PATH_SNAP_LABELS`).
  
  `@weasel-js/geom` adds `createPathSnapIndex`, `findPathSnap`, `findPathSnaps`, `PATH_SNAP_KINDS`, and `pathAwayFromAnchors`.
- 71c079d: Path structure edits on an `AnchorSet`: `setSubpathStart(set, flatIndex)` makes an anchor its subpath's first — a closed subpath turns to start there, an open one reverses when given its last anchor — and `reverseSubpaths(set, subs?)` runs subpaths the other way without changing their shape, a closed one keeping its start anchor. `flatIndexesAfterReverse` says where a selection's anchors went, `subpathsOfAnchors` which subpaths hold them, and `directionMarks(set)` gives a point and heading at the middle of every segment, for drawing which way a path runs. Anchors move whole, so anything an anchor carries beside its point and handles goes with it.
  
  Segments convert in place: `convertSegments(set, segs, to?)` turns lines into curves with handles at their thirds, drawing the same line, and curves into lines by dropping the two handles that shape them; with no `to` it flips the lot. `segmentsBetweenAnchors(set, flatIndexes)` names the segments whose two ends are selected, and `isSegmentStraight` reads one.
  
  Anchors as typed numbers: `readAnchorFields(set, flatIndexes)` answers the selected anchors' X and Y — `null` where they differ — and a lone anchor's handle X, Y, angle and length; `writeAnchorField(set, flatIndexes, field, entry)` sets a value on every anchor or offsets each by an amount (`{ to }` or `{ by }`).
  
  `remapAnchorValues(values, stride, before, after, origins)` carries an array kept per anchor, such as vertex colors, through an edit `editAnchorSetTracked` reported, and `anchorOriginsOf(before, after, origins)` says where each anchor came from, for arrays that need more than a blend. A `PointOrigin` on an anchor's own point now carries `reversed: true` when its subpath runs the other way through it after the edit, read from which way its neighbors followed it before.
  
  A typed handle moves as a drag to that spot would: on a smooth anchor the opposite handle mirrors it, turning with it and taking its length, and on a corner it stays put.
- dcca70c: Three warp tools bend the selected paths and keep the warp editable until it is expanded. `useDistortTool` drags the four corners of the selection's box on their own, mapped bilinearly (`mode: 'free'`) or projectively (`'perspective'`, which keeps straight lines straight). `useEnvelopeTool` drags the points of a mesh over the box (`rows`, `cols`), interpolated as a bicubic surface or as one Coons patch per cell (`mapping`). `usePuppetTool` pins a path where it is clicked and bends it when a pin is dragged, moving everything else as rigidly as the pins allow; Alt-click takes a pin out. Pass them through `<SceneCanvas tools>`; their keys are F, M, and B, and `keybinding` overrides or (with `null`) omits one. Their drag and pin actions read the same settings as params, so `<SceneCanvas tune>` can set them too, and the controls drawn over a path holding no warp yet are drawn from those tuned settings. `ActionsRegistry.paramsOf(id, given)` answers the params an invocation would start with, tunings included, and `<SceneCanvas>` publishes it as the `actionParams` dep.
  
  A warp is held on each path as `data.warp`, beside the geometry it made, and survives moving, resizing and rotating the node. Two new actions in the `paths` preset work on whatever warp the selection holds: `expandWarp` drops it, leaving plain geometry, and `configureWarp` remakes it with new settings. Editing the path's anchors, or any path command, also drops it. `withPathWarp` builds a node that opens already warped; `heldPathWarpOf` and `resolvePathWarp` read one back.
  
  `@weasel-js/geom` adds the maps underneath — `bilinearQuad`, `projectiveQuad`, `bicubicMesh`, `coonsMesh`, and `rigidPuppetMap` — and `warpPath(path, map, { tolerance })`, which carries any path through any point map and refits each segment as cubics within the tolerance, keeping every anchor. `PathWarp` describes a warp as data, with `applyPathWarp`, `warpControls` and `moveWarpControl` over it.
- 5f12888: A puppet warp bends through the shape rather than across the plane. The shape's fill is triangulated with its outline as triangle edges (`puppetMesh`) and deformed as-rigid-as-possible (`createArapSolver`), so two limbs that nearly touch no longer move together when a pin on one is dragged. Both linear systems are factored once per pin set; a drag frame only re-solves them.
  
  Breaking: the warp API moved out of the root `@weasel-js/geom` entry into a new `@weasel-js/geom/warp` entry, because a puppet needs the optional `earcut` peer to triangulate. `pathWarpMap` now takes the source path as its second argument, and `rigidPuppetMap` is gone; `puppetMap(source, pins)` replaces it.
- d18df3e: A hard puppet warp no longer folds the outline back on itself. The as-rigid-as-possible solve now
  runs five local/global rounds after its two linear steps, and when those leave any triangle turned
  over, an injective pass rights them with the pins held exactly, so `warpPath` no longer refits a
  backward stretch as a loop or a spike. Every puppet-warped shape redraws a little differently.
  
  `ArapSolver.solve` takes options: `iterations` caps the local/global rounds (0 gives the two linear
  steps alone), `injectiveIterations` caps the injective pass (0 skips it), and `trace` is called with
  every vertex's position after each stage. New exports: `ArapSolveOptions`, `ArapStep`, `ArapStage`,
  `ARAP_ROUNDS`, and `ARAP_INJECTIVE_ROUNDS`.
- 46c731d: `puppetSolve(source, pins, opts?)` in `@weasel-js/geom/warp` returns the mesh `puppetMap` deforms for a pin set and where its vertices land, solved with `createArapSolver`'s options: pass `trace` to see every stage of the solve, or the round caps to bound it. `puppetMap` places points by the same solve, so with the default options the two agree. It is additive.
- 36eca7a: Breaking: `useAnimator` moved to `@weasel-js/animator/react`; the root entry has no React. `@weasel-js/core/math` no longer reaches routing or animator in its types. geom exports `FramedBox`. New `@weasel-js/font/metrics` entry carries `parseBmFont`, the face-metric readers and `cssFamilyName` with no DOM in its types, and `@weasel-js/diagram/layout` measures through it, so neither it nor `@weasel-js/diagram-elk` needs a browser. `faceMetricsOf` takes any value with `entry` and `outlineFace`, a `ResolveResult` included.
- c1680fd: A rectangle stored as a rect `data.path` can be edited in path edit: it shows its four corners as anchors, and the first edit stores it as the equivalent polygon, in the same undo step as that edit. Entering and leaving path edit without editing leaves it a rect. The path commands that act on the selected paths, such as offset, now take a rectangle too. Additive: `asPolygonPath` (geom, re-exported by core) returns any `Path` as a command stream, a rect as its corners clockwise from its origin, the order `countPathAnchors` numbers them in, so per-anchor colors keep their corners; core's `hasEditablePath(node)` says whether path edit can show anchors for a node.
- 0430dcc: Every type a public signature names is now exported, so the API reference links it. Signatures that named a file-local point alias (`Pt`, `XY`, `Vec`) take geom's `Point`, and ones that named a local `AnyScene` or `AnyNode` say `Scene<unknown, string, unknown>` or the node type outright. Newly exported: core's `AnnotationFlag`, `AnchorEdit`, `JoinPlan`, `PathEditPreview`, `PathStorageKind`, and `ViewPoseAdapter`; diagram's `RoutedScene`; prefs' `UsePrefsStoreOptions`; symmetry's `SymmetryKindDef`; path-tools' `WarpToolOptions`; and ui's `SceneLayerListProps`.
- c2048de: `@weasel-js/path-tools` adds `useShapeBuilderTool` (Shift+M), which builds shapes from the faces two or more selected paths cut each other into. The face under the pointer is shown; a drag unites every face it passes through into one path standing in for the first face's source, so it wears that source's paint, and an Alt-drag deletes them instead, Alt being read live through the drag. A click takes a single face. Every face not taken becomes a path of its own, and each gesture is one undo step. With fewer than two paths selected, a drag marquee-selects. `mode: 'delete'` swaps the two, so a plain gesture deletes and Alt unites. It reads the `booleansAdapter` dep the Pathfinder actions use, and counts an unfilled stroke as the region it covers, as they do.
  
  Core's `<SceneCanvas>` now publishes a `booleansAdapter` of its own over its path leaves (`data.path` drawn through the pose's box), so the Pathfinder actions and the shape builder work on a canvas whose consumer publishes none. A result is minted from the source it stands in for, keeping its layer, parent, frame, and data. A consumer's `useBooleansAdapter` under the canvas still replaces it — for text operands, which this one does not read. `useBooleansAdapterSource` is the hook behind it.
  
  `planShapeBuilder(adapter, opts)` is the engine under it: the faces, `faceAt(x, y)`, and a `commit(picked, 'merge' | 'delete')` that writes the batch. `facesAlong(plan, run, step)` answers the faces a run of points passes through, in the order it enters them.
  
  Core's `createPathOverlay({ id })` holds paths that are not nodes and gives a world-space `RenderLayer` drawing them over the scene, for a tool's `overlay` or a canvas's `layers`. Each path names a role, styled by `PATH_OVERLAY_ROLES` (`'chrome'`, `'picked'`, `'remove'`) or the caller's own.
  
  `@weasel-js/geom` adds `pathFacePieces(...paths)`: `pathDividePieces` with a region that falls apart split into one piece per connected part.
- 9073669: Path edit has tools: a set of named tools, one active at a time, that each change what a plain drag in path edit does. With none on, a drag edits anchors as before. The `editAnchors` dep carries the active one as `tool` and switches it with `setTool(id | null)`; a `<SceneCanvas pathEdit>` host may own it by also giving `tool()` and `setTool(id)`, as it already owns the open path. A tool belongs to the open path, so leaving path edit puts it down. `pathEditToolAction(tool, label, icon)` makes a bar toggle for one (id `pathEditTool.<tool>`, group `anchors`, pressed while on), and `pathEditTool.exit` puts the tool down on Escape, so a second Escape leaves path edit. While any tool is on, `editAnchors`, `bendSegment`, `marqueeAnchors`, and `selectAnchor` stand aside; Alt-click still inserts an anchor.
  
  The first tool is the Simplify brush, a local version of the Simplify command. Its toggle, `pathEditTool.simplifyBrush`, sits in the `anchors` bar with the icon `core:simplifyBrush`. While it is on, a plain drag gathers every anchor a round brush passes over, and each unbroken stretch of them along a subpath is refitted as one span by Simplify's own fitter, at a tolerance in world units (default 1, as for Simplify). Only the anchors the shape does not need within that tolerance go, corners stay, and anchors outside the brush are left exactly as they were. The path previews the result during the stroke, release commits one undo step, and Escape mid-stroke cancels it. The action is `simplifyBrush`, in the standard actions and the `paths` feature preset; `ActionParamSchema` types its `radiusPx` (screen pixels, default 12) and `tolerance` for `<SceneCanvas tune>`. The cursor over the canvas is the brush ring, as wide as the brush a drag there would start, a tuned radius included.
  
  An action's hover `cursor` may now be a function of the params the winning binding would start it with, tunings included; `actionCursor(action, params)` reads either form, and `resolveOnly` reports the winning binding's `params`.
  
  Path edit draws the open path's outline as a thin accent line over its own paint, so a path stays visible under its markers, and an unselected anchor that sits closer to a neighbor on screen than a marker is wide is drawn as a small dot, so a dense freehand run reads as a line of dots rather than a solid band. `PathEditingOverlayStyle` takes `outlineStroke`, `outlineWidthPx`, and `denseDotRadiusPx`.
  
  `@weasel-js/routing` adds a `brush` overlay variant: `{ kind: 'brush', points, radiusPx }`, the world path a round brush has taken and its radius on screen. `<SceneCanvas>`'s dispatcher overlay paints it as the swept band and a rim at the brush's position, gated by the `action.brush` chrome-caps id.
  
  `@weasel-js/geom` factors Simplify's fitter onto a span: `simplifySpan(sub, closed, from, to, tolerance)` refits one stretch of a subpath and `simplifySubpath` a whole one, both of which `simplifyPath` now runs on. `simplifyAnchorsAt(set, flatIndexes, tolerance)` refits each unbroken run of the named anchors, and `anchorsUnderBrush(set, from, to, { radiusPx, scale })` answers the anchors within `radiusPx` of a segment, measured on screen.
- f082c83: A Smudge brush: a round brush that pushes the outline of the selected paths along with the pointer. Points under the brush move with it, most at its center and not at all at its rim, and a segment the brush meets that is longer than a third of its radius is subdivided until it can bend there.
  
  `@weasel-js/geom` adds `smudgePath(path, opts)`, one dab of the brush.
  
  `@weasel-js/core` adds the `smudgeBrush` action to the `paths` preset and `useSmudgeBrushTool` (key S), whose drag routes to it. The action's `radiusPx` (screen px) and `strength` params are set with `<SceneCanvas tune>` and read on every move, its cursor is the Simplify brush's ring at that radius, and a stroke is one undo step.
- db8c16e: One snap pipeline for every gesture. Move, resize, rotate, insert (drag and click-place), pen and spiro placement, pen handles, anchor and handle drags in path edit, measure, and the symmetry center all begin a session on the `snap` dep at press and ask it each frame where their point lands. Every kind of target is a snap source, and one resolver ranks all of their candidates together: a point beats a line, a real target beats a fallback such as the grid, then the smaller move on screen wins, then source order. One readout layer draws what the result met. `docs/snapping.md` is the reference.
  
  **Breaking: removed APIs, with their replacements.**
  
  - `SnapDep.point` is gone: the `snap` dep is `begin(req)`, which returns a `SnapSession` (`at`, `angle`, `end`).
  - `<SceneCanvas toolOptions={{ snapPoint }}>` is gone: register a source in `<SceneCanvas snap={{ sources }}>`, `gridSnapSource` for a grid.
  - `selectTool.snap`, `SnapStrategy`, and core's `snap()` behavior adapter are gone: a grid is `gridSnapSource({ spacing, origin?, unitSystem? })`, ruler guides `guideSnapSource(getGuides)`. A pose that is neither a rect nor a `Path` passes its `OriginProjection` as `snap={{ originProjection }}`. Moving from `selectTool.snap: gridSnapStrategy(…)` to `gridSnapSource` also snaps resize corners, inserts and pen clicks to the grid, not only a move's origin.
  - `@weasel-js/guides`: `gridSnapStrategy`, `guideSnapStrategy`, `GuideSnapOptions`, `DEFAULT_GUIDE_TOLERANCE_PX`, and `pointSnapToGrid` are gone, and so are the `@weasel-js/guides/move`, `/resize` and `/insert` subpaths with their `snapToGrid`, `snapToGuides`, `SnapToGuidesMoveArgs`, `SnapToGuidesResizeArgs` and `SnapToGuidesInsertArgs`: use `gridSnapSource` and `guideSnapSource`. An import of `snapToGrid` from `@weasel-js/core/move` (a subpath that no longer had it) becomes `gridSnapSource` from `@weasel-js/guides`.
  - `@weasel-js/guides`: `alignMoveBehavior`, `alignInsertBehavior`, `alignResizeBehavior`, `AlignMoveArgs`, `AlignmentBehaviorBase`, `matchAlignment`, `MOVE_ANCHORS`, `AlignAnchor` and `AlignMatchResult` are gone: `alignmentSnapSource(opts)` snaps to siblings' edges and centers and `spacingSnapSource(opts)` to equal gaps, on move, resize and insert alike. `matchSpacing` and `measureGaps` stay.
  - `PointSnapBehavior`, `PointSnapContext`, `PointSnapResult`, `PointSnapFrame`, `ResizePolicy.pointSnap`, `useResizePolicy`'s `pointSnap`, and the resize option `pointSnapBehaviors` are gone: a resize snaps its dragged corner or edges through the session, so any source snaps it.
  - `lockAspectWithModifier` (with its `{ key }` option) and `DEFAULT_RESIZE_BEHAVIORS` are gone from `@weasel-js/core/resize`: Shift's aspect lock is the resize's `snap.constrain` role.
  - `snapRotationWithModifier`, `DEFAULT_ROTATION_SNAP_STEP` and `DEFAULT_ROTATE_BEHAVIORS` are gone: rotation snaps through `rotationSnapSource`, which every canvas asks, and the `snap.constrain` role (Shift) adds the 15° steps. `rotate: { behaviors: [] }` no longer turns rotation snapping off; `<SceneCanvas snap={{ omit: ['rotation'] }}>` does, and a source with the id `'rotation'` replaces the default.
  - `constrainTo45` is gone from `@weasel-js/core`: the pen's handle Shift is the session's angle step.
  - `usePenTool`'s `snapPoint` and `anchorSnapRadius` options are gone, and `useDragRect`'s and `useDragRadial`'s `snapPoint`: the pen and the drag gestures snap through the `snap` dep (`pathSnapSource` for anchors, `gridSnapSource` for a grid). A pen anchor joins an open end within `targets.penCloseHitPx` of the press before any snap.
  - kernel3d's `createSnap()` took nothing and snapped nothing; `createSnap(world, { sources?, reachPx?, store? })` takes the world and snaps.
  
  **New.**
  
  - `<SceneCanvas snap={{ sources, omit, reachPx, originProjection, readout, readoutStyle }}>` (`SceneCanvasSnap`), a feature preset's `snapSources`, and `useSnapSource(source)`.
  - One reach for every source that sets none, the kit setting `targets.snapPx` (8 screen px; `DEFAULT_SNAP_PX`).
  - The snap source contract: `SnapSource`, `SnapCollect`, `SourceCandidate`, `Locus`, `SnapProbeAt`, `SnapGesture` (with `'handle'`), `SnapEdge`, `SnapEdges`, `AngleCollect`, `AngleCandidate`, `SnapMark` and `SnapMarks`; the session types `SnapBegin` (with `reachRad` and `theta0`), `SnapConstrain`, `SnapMods`, `SnapOutcome`, `SnapResizeBox`, `SnapSession`.
  - Sources: `pathSnapSource` with `PathSnapSourceOptions` (and `only`), `measureEndSource` with `MeasureEndSourceOptions` (`reachPx`), and `rotationSnapSource` in core; `gridSnapSource`, `guideSnapSource`, `alignmentSnapSource` and `spacingSnapSource` in guides; `handleSnapSource` and `HandleSnapOptionsInput` in path-tools (`createHandleSnapPreset` and `createHandleSnapExtension` take options or a thunk of them, and the preset registers the source); `boxSnapSource`, `alignPlaneSource`, `groundGridSource` and `GroundGridSourceOptions` in kernel3d.
  - The modifier roles `snap.suspend` (Ctrl) and `snap.constrain` (Shift), declared by every snapping action: `SNAP_ROLES`, `snapMods`, `SNAP_ANGLE_STEP` (the one 15° step for a line insert, a measurement, a rotate and the symmetry axis), `SNAP_AXIS_STEP`, and `stepAngles`.
  - The readout: `createSnapReadoutLayer`, `SnapReadoutStyle`, `createSnapOutcomeStore`, the `snapReadout` dep (`SnapReadoutDep`), and the drawing helpers `tickedSegment`, `pillCommands` and `measuredSegmentCommands`. The debug overlay's `snap` feature draws every candidate the resolver weighed.
  - Building blocks for a host's own session: `resolveSnap` and its types in `@weasel-js/geom/nd`, with `stepLine` and the flat math under it (`Flat`, `Vec`, `flatDim`, `closestOnFlat`, `closestBetweenFlats`, `intersectFlats`); `gatherSnapCandidates`, `resolvedSnapMarks`, `snapSourcesFor`, `GatherSnapOptions`, `SnapCandidateMark` and `SnapGeometry` in core; `pointSnap`/`PointSnap` for a tool placing points.
  - `@weasel-js/geom/3d` gains `vec3`, `distance`, `lerp`, `pointOnRay`, `aabbOfPoints`, `closestPointOnLine`, `closestPointOnSegment` and `closestPointsRayLine`.
  - `@weasel-js/core/test-seams` gains `createSnapSession2dForTests` (with `SnapSession2dOptions`), a 2D session for tests outside core; it is not public API.
  - kernel3d: `projectSnapMarks` with `ScreenLine` and `ScreenPoint`, `projectPoint`, and `Snap3dOptions`.
  - `InsertDep.commit` and `InsertDep.build` take an optional `ends: InsertEnds` (the drag's start, end and `fromCenter`); click-place passes them too. kernel3d's `createInsert` builds its footprint from the two ends cast onto the ground, so a 3D click-place centers its footprint on the snapped ground point.
  - path edit: `PathEditDragStart.snap`, `PathEditDrag.end`, `SnapMods.hold`.
  
  **Behavior changes.**
  
  - Every `<SceneCanvas>` snaps point gestures to other nodes' anchors — rect and text corners, ellipse quadrants, path anchors — through a default source with `pathSnapSource`'s id, `'path-snap'`: pen placement and handle tips, spiro points, anchor drags, line and box insert, click-place, measure ends and the measurement end drag, and the symmetry center; not move, resize or rotate. `snap={{ omit: ['path-snap'] }}` drops it, and a consumer's own `pathSnapSource()` replaces it rather than doubling. A point target on the gesture's own `origin` is never offered, so a handle tip does not stick to its anchor.
  - A grid gives way to a target in reach on its axis, where alignment used to add its delta on top of the grid's. Guides and alignment reach 8px, not 6.
  - Ties between equally good results break by source order, then by the order a source yields its targets.
  - Ctrl suspends snapping on every snapping gesture, a pen drag and an anchor drag included; a handle drag keeps Ctrl as its length lock.
  - A rotate snaps to quarter turns and to other nodes' angles without Shift (new); near the pivot its reach is capped at 30°.
  - Shift on a move locks it to the horizontal, vertical or 45° line through the press (new), and so does Shift on an anchor drag (new).
  - Shift on a line insert, a measurement or a pen handle puts the end at the pointer's nearest point on the stepped line through the start (it used to keep the drag's length), and that line meets snap targets.
  - An anchor drag meets every point-gesture source, a grid included.
  - A multi-root move snaps each root's origin, the nearest winning, not only the first node's.
  - A move's behaviors run on the snapped delta, and a behavior's translate stands, so a container's slot preview wins over a snap target in reach.
  - A measurement end drag keeps its offset from the press (it used to jump the end to the pointer), and no longer snaps to its own measurement's ends.
  - kernel3d's `translate` puts its plane at `up · position`, the same as before for +y up.
- 4df0749: The path constraint solve is sparse. Each constraint's derivatives are analytic rather than central differences, and each step solves the damped normal equations by a Cholesky factorization kept inside the envelope of a reverse Cuthill-McKee ordering, rather than by dense elimination of an `m × m` matrix built from a full `m × 2n` Jacobian. A chain of constraints along a path now costs time close to linear in its length: a drag frame on a 200-anchor staircase went from about a second to a few milliseconds. Results are unchanged.
- Spiro curves: a curve drawn by its on-curve points alone. `@weasel-js/geom` solves one with `solveSpiro(points, closed)`: an Euler-spiral segment, whose curvature changes evenly along it, runs between each pair of points, and the segments are solved together so tangent and curvature carry straight through every `smooth` point. A `corner` lets its two sides turn independently, `left` continues the straight segment arriving at it, and `right` runs the curve into the straight segment leaving it. `spiroToPath(contours)` writes the solved curve as cubics, splitting a segment wherever one cubic would stray more than a ten-thousandth of its length, and reports which anchor each point became; `spiroContoursOf`, `spiroControlPath` and `spiroContoursFromControl` read the points back out of such a path and in from an edited control path. The `spiro` curve representation in `@weasel-js/geom/curves` now uses the solver.
  
  Breaking: `SharedAnchor.spiroType` takes a `SpiroKind` (`'smooth' | 'corner' | 'left' | 'right'`) where it took `'g2-smooth' | 'g4-smooth' | 'corner'`. G4 points were never solved as such.
  
  `@weasel-js/core` lets a path be drawn from another form it keeps beside it. A node's `data.representation` holds the form, named by its `kind`, and a `PathEditExtension`'s new `representation` (a `PathRepresentation`) says how path edit reads and writes forms of that kind: `editPath` gives what path edit shows and moves in place of the drawn path, `store` turns an edit of it back into the drawn path and the form, the live drag preview included, `anchorMarkers` shapes each anchor's marker (`AnchorMarkerShape`), and `segmentPress` takes a press on the outline in place of Bend segment. A form no representation on the canvas reads is edited as its drawn path and dropped, and `representation` joins `GEOMETRY_BOUND_DATA`, so a path command that replaces the geometry, such as Join or Simplify, leaves plain geometry. `pathEditPathOf` and `storeEditablePath` take the extensions to consult; the `editAnchors` dep's new optional `getOutlinePath` gives the drawn path the segment affordance hit-tests. The insert dep's `'path'` extras take a `data` laid under the path, and `createPointerFollower` is exported for tools that trail the pointer.
  
  `@weasel-js/path-tools` draws and edits spiro curves, all from `src/spiro`. `spiroPreset`, in `pathTools`, brings the spiro representation: a spiro node, `data.path` plus a `{ kind: 'spiro', kinds, at }` form (`spiroNodeData`, `spiroOf`, `withoutSpiro`), is edited through the straight-sided control path through its points, and every edit solves the curve again. Each point draws by its kind: a circle for smooth, a square for a corner, a half-disc facing away from the line for `left` and `right`. Dragging the curve between two points adds a smooth point there and drags it. The preset also brings `setSpiroKind`, which sets the kind of the points selected in path edit, and `releaseSpiro` ("Convert to path"), which turns a spiro curve into an ordinary path. The spiro tool, `useSpiroTool` (Shift+P), mounted through `<SceneCanvas tools>`, places points by clicking, each of the kind its `spiro.placePoint` action's `params.kind` names, Alt-click for a corner, and inserts the curve through the `insert` dep as a `'path'` carrying its form. Its glyph is `path-tools:spiro`.
- 365ab72: Spiro curves have a `g4` point kind: tangent, curvature, and the curvature's first two derivatives all carry through it, so a run of `g4` points bends more evenly than `smooth` ones. A segment with a `g4` point at either end is a cubic-curvature segment rather than an Euler spiral: `fitEulerSegment` takes the two higher terms (`k2`, `k3`) as optional arguments, `EulerFit` carries them (zero on an Euler spiral), and `eulerCurvatureDerivativesAt` answers the curvature's first two derivatives. Where such a segment meets a point that is not `g4`, its curvature's second derivative is zero there. `setSpiroKind` gains the kind as a variant, and path edit marks a `g4` point with a diamond.
- 7a31f9d: `textToPath` and `textToPathsByPaint` outline synthetic-bold text instead of throwing. A glyph whose weight is faked from a lighter face grows by the distance the renderer's field shift moves its edge (`SYNTH_BOLD_AMOUNT` of the field's span per texel of the atlas, 0.01 em a side on Inter's), with mitered corners and its curves kept. The `'synthetic-bold'` `TextOutlinesFailure` reason is removed, which breaks code that names it.
  
  New in `@weasel-js/geom`: `growRegion(path, distance, { join, miterLimit, tolerance })`, a filled region grown outward without a boolean. Each contour is offset, curves stay curves, and the grown contours overlap where they meet, filling once under `'nonzero'`. New in `@weasel-js/font`: `SYNTH_BOLD_AMOUNT` (moved from the renderer) and `syntheticBoldGrowth(source, family, weight, style)`, the growth in em for the atlas serving a face.
- 4cec295: A `tangent` path constraint keeps an anchor's two handles on one line through it, pointing apart — G1 continuity — with their lengths free. Additive.
  
  The solver now works over handles as well as anchors: each handle is an offset from its anchor, so it rides with the anchor as before, and becomes a variable only where a `tangent` reads it. `ConstraintPoint` carries `inHandle` and `outHandle`, `pathAnchorPoints` reports them, `solvePathConstraints` writes the turned handles back, and `solveConstraints` takes `heldHandles` beside `held`. `constrainPathEdit` holds the handles an edit moved, so a handle drag finished through it turns the other handle and leaves the dragged one where the pointer put it. A tangent on an anchor missing a handle cannot hold and is reported as unsatisfied; one the solve could satisfy only by shrinking a handle to nothing is a conflict. `constraintApplies` says whether a constraint can be solved over a set of points.
  
  In `@weasel-js/path-tools`, `constrainAnchors` with kind `tangent` constrains each selected anchor that has both handles, and the overlay marks a tangent anchor with a line touching a circle.
- 1faab2d: Trim segment. `useTrimTool` (key Y) hands a click to the new `trimPath` action, which removes the clicked piece of a stroke between the nearest crossings on either side, with any other node's outline or with the stroke itself. Curves split where they are cut and stay curves, a closed shape opens, an end piece runs back to the first crossing, and a stroke with nothing left is deleted, each as one undo step. While the tool is up it draws the piece under the pointer dashed, from the same `planTrim` the click commits. The action is in the standard actions and the `paths` preset.
  
  Extend to next path. The new `extendToMeet` action carries open ends along their tangent to the next stroke they meet: the selection's ends, the selected end anchors in path edit, or, with `useExtendTool` (key U), the end nearest a click. A straight end grows longer and a curved one gains a straight run. It is in the standard actions and the `paths` preset, with no key of its own.
  
  `@weasel-js/geom` adds what these stand on: `intersectSegments`, `pathSegments`, `pathCrossings`, `trimPathAt`, and `extendToMeet`, `lengthenOpenEnd`, `openEndRay`, and `openPathEnds`.
- d705830: A stroke can be drawn with a broad nib. `Stroke.nib` is `{ angle, ratio }`: the nib's edge in radians counterclockwise on screen, and its thinnest width as a fraction of its widest. The stroke is its full width moving across the nib and `ratio` of that moving along it, an elliptical pen's width in between, and it multiplies `vertexWidths` where both are set. Each side of a corner keeps its own width, so a square drawn with a level nib has thin level sides and full upright ones right up to the joins; a round join's arc runs between the two. `strokeToPath`, the renderer's ribbon cache, and SVG export follow it, and since a nib only ever narrows a stroke, bounds and culling are unchanged. `@weasel-js/stroke` adds `nibWidthScale`, the nib as a `WidthScale`, and `widestStrokeWidth`, which culling, picking, and flattening now share; picking used to ignore `vertexWidths`. Draw's stroke properties gain a Nib switch with its angle and thinnest ratio.
  
  A `vertexWidths` entry is a `VertexWidth`: a number, the full width centered on the path as before, or a `{ left, right }` pair giving each edge its own distance from the path, `right` being the side the normal `(−dy, dx)` points to, below a path running in +x on screen. Every reader resolves an entry through `vertexHalfWidths(entry, fallback)` in `@weasel-js/paint`: the tessellator, which carries the difference between the sides as the new `Polyline.offsets` through trimming, dashing, and the nib, and centers caps between the two edges; `strokeToPath`; the inner and outer ribbon; bounds, culling, and picking, through `widestHalfWidth`; and SVG, which writes a pair as `left/right` in `wzl:vertex-widths`. `vertexWidthFromSides` writes equal sides back as a number, and `scaleVertexWidth` scales either form. An entry of zero is now a zero width; it used to take the stroke's `width`.
  
  `useGirthTool` (Shift+W), in `@weasel-js/path-tools`, edits `vertexWidths` by dragging the stroke's edges. Hovering near either edge marks the grab point on it and the width point a press there moves: the anchor at that spot, or one inserted between two with `insertAnchorOnSegment`, so the path keeps its shape. The grabbed edge follows the pointer along the path's normal and the other mirrors it, writing a number; dragging inward pinches the stroke, down to zero. Alt-drag moves the grabbed edge alone and writes a pair. The drag moves the edge as drawn, so under a nib the stored width changes by more. Every drag is previewed live and committed as one undo entry. Alt-click on a width point clears it, so it takes the stroke's `width` again. The stroke last touched shows its anchors, with a line across the stroke at each that has a width. `strokeEdgeNear` in `@weasel-js/stroke` is the hit test behind it: the edge of a stroke nearest a point, measured along the path's normal, with each side's distance as drawn.
  
  A dashed stroke now keeps its per-vertex widths, which it used to drop. The anchor-parameter rule that trimming and dashing share is `anchorParamsBetween` in `@weasel-js/geom/tessellate`.
  
  SVG has no variable width. `serializeSvg` writes a stroke with `vertexWidths` or a `nib` as its outline: the path keeps its stroke attributes at `stroke-width="0"`, which draws nothing, with the real width, the per-vertex widths, the nib, and its markers in the `wzl` namespace, and the outline follows as a filled path in the stroke's paint that draws the marker heads. A node with an opacity wraps both in one group carrying it, so they composite as one layer. Other viewers draw the outline; `parseSvg` drops it and reads the stroke back off the path, and a transform it bakes in scales the per-vertex widths with the width.
- 329aa39: A polygon-pose node rotated after a warp keeps its warp. `resolvePathWarp` used to recover only a move or a resize of the stored coordinates; it now recovers any affine rewrite of them, with the new `fitAffine` in `@weasel-js/geom` (the least-squares affine map between two point sets, falling back to a similarity for points on one line).

## 1.10.1

### Patch Changes

- cbd5b4d: `@weasel-js/geom`'s six-number affine type is `Affine`, no longer `Mat3`. It sat one capital letter from `mat3`, the namespace over the nine-element column-major `GlMat3` a GL uniform takes, and the two are different matrices. `mat3.toAffine` and `mat3.fromAffine` already named the conversion this way.
  
  Breaking: `import type { Mat3 } from '@weasel-js/geom'` becomes `import type { Affine }`. The values are unchanged, and so are the free functions beside the type (`identity`, `multiply`, `invert`, and the rest).
- aaa2b4f: Path edit has two commands for the selected anchors' handles. `retractHandles` collapses them onto their anchors, making sharp corners; a segment whose ends both lose their handles turns straight. `makeHandlesSymmetric` gives each anchor two handles of equal length pointing opposite ways, making it smooth: the shared direction splits the difference between the two handles' own, the shared length is their mean, and an anchor with one handle mirrors it. The ends of an open path are skipped. Both are in the standard actions and the `paths` feature preset, in the `anchors` group, with icons `RetractHandlesIcon` and `SymmetricHandlesIcon`, and are disabled when they would change nothing.
  
  Dragging a control handle with Shift held keeps it at the angle it had at the press and changes only its length; it can shrink onto its anchor but not flip through it.
  
  `@weasel-js/geom` adds the edits underneath: `retractHandles(set, flatIndexes)`, `makeHandlesSymmetric(set, flatIndexes)`, and `handleAlongItsAngle(anchor, handle, to)`.
- c7b7ed5: In path edit, dragging a segment bends it: the point pressed follows the pointer and the segment's two handles move to carry it, and a straight segment becomes a curve. An end anchor that was smooth stays smooth, its other handle turning at its own length. It is the `bendSegment` action, in the standard actions and the `paths` feature preset. A drag that starts on an anchor or off the path still moves anchors or draws the marquee, and on a canvas with no mode registry a drag that starts on the edge no longer moves the shape.
  
  Path edit now lays a `segment` affordance along the edited path's outline, under its anchors and controls, and `bendSegment` binds to it. Affordance regions take a new shape for it, `{ kind: 'outline', path, hitRadiusPx }`: hit within that many screen pixels of the path's outline. `@weasel-js/routing` adds `isSegment` for that hit and `isPathEditPart` for any anchor, control, or segment hit; `move` turns down a press on any of them.
  
  `bendSegment(set, grip, dx, dy)` (`@weasel-js/geom`) is the edit underneath, taking the `{ sub, segIdx, t }` that `segmentAt` reports.
- ee59ccd: Deleting an anchor keeps the curve's shape. The segment that replaces the two either side of it keeps the directions they left and arrived with, and its handle lengths are now fitted to them rather than set to a third of the chord, so deleting one anchor of a circle leaves a round arc instead of a flat lobe. An anchor that was inserted on a curve and then deleted gives back the original curve. A gap between two straight segments closes with a straight one.
  
  `fitCubicWithTangents` (`@weasel-js/geom`) is the fit underneath: the one cubic through a run of samples whose control points keep given end tangents.
  
  Breaking: `fitCubicThroughDeletion(prev, next)` becomes `fitCubicThroughDeletion(prev, removed, next)`, since the fit needs the anchor being removed.
- 9eefcc7: The READMEs of `@weasel-js/geom` and `@weasel-js/gestures` are overviews now: what is in the package, how its parts relate, and examples, where each used to be an install line and an empty import. Each links to its page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, which shows the README beside the package's guides, API reference, and demos. No code changed in either.
- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.
- d8b51a4: Geometry for the path commands. `simplifyPath(path, tolerance)` refits a path with as few anchors as hold it within the tolerance, keeping corners, the ends of open subpaths, and long flats between curves. `snipPathsAtCrossings(paths)` (in `@weasel-js/geom/booleans`) cuts each path's stroke wherever another of them crosses it. `averageAnchorsAt` moves anchors to their mean position on one or both axes, and `joinAnchorsAt` / `joinSubpathEnds` join two open-subpath ends, closing a subpath or merging two, with `subpathEndAt` and `closestOpenEnds` to find them. In `@weasel-js/stroke`, `offsetPath(path, distance)` grows or shrinks the region a path fills, taking a stroke's miter, round, or bevel joins, and refits the result as curves.
- 62e766c: Editing the points of a skinned path keeps its weights with its points. Inserting, deleting, cutting, nudging, and dragging anchors, and continuing or joining the path with the pen, now write the node's `data.skin` in the same undo entry as its path, so one undo restores both. Before, the weight arrays kept their old numbering and every point after the edit followed the wrong joints. A new point takes weights between those of the anchors either side of it, by its distance to each; a point drawn past an end takes the end's. Hand-painted weights are kept: nothing is weighed again from the bones.
  
  Adds API: `editAnchorSetTracked(path, edit)` is `editAnchorSet` that also answers `origins`, where each point of the new path came from in the old one, and `remapPointValues(values, origins)` carries an array kept per point through that edit. `remapSkin(skin, origins)` does the same for a skin. `EditAnchorsDep.applyEdit` and `editOps` take `origins` as an optional fourth argument; a dep of your own that ignores it leaves a skin as it was.
- ab9ea7a: A stroke more than twice as wide as the flatten tolerance now flattens its curves in steps of at most 10°. Before, a tight bend under a thick stroke took steps of 40° or more and showed visible facets on the stroke's edges. Thinner strokes still flatten on the same vertices as their fill. `extractPolylines` takes a new `maxTurn` option, and `flattenCubicWithArcLen` and `flattenQuadraticWithArcLen` take a trailing `maxTurn` argument.
- e962494: New package, `@weasel-js/symmetry`: live symmetry groups. A group's copies (a mirror at any angle, both axes, a point, radial, kaleidoscope, or a repeat with an optional glide) are drawn from its real children. Every edit to a child therefore reaches every copy, a click on a copy selects the child it copies, and `bakeSymmetry` turns the copies into real nodes. `createSymmetry(scene).contribution` draws the guide with draggable center, axis, and step handles, sends every tool's shapes into the active group, and keeps a path that is its own image under its group symmetric while its anchors are dragged or nudged.
  
  Core gains what the package is built on, and each piece is usable on its own:
  
  - `ContainerNode.copiesFromPose`: a container draws its subtree again under each affine it returns. Hit tests reach into the copies, and the clip travels with each one. Additive.
  - The `insertInto` dep: the container the `insert` dep puts new nodes into.
  - The `pathSymmetry` dep: transforms that anchor drags and nudges keep a path symmetric under.
  
  `@weasel-js/geom` adds `anchorSymmetry`, `anchorSymmetries`, `translateAnchorsSymmetric`, and `moveHandleSymmetric`. `@weasel-js/svg` writes a container's copies as transformed groups.

## 1.10.0

### Patch Changes

- a86d79f: geom: the anchor-set edits live here now (`editAnchorSet`, `translateAnchorBy`, `moveHandleTo`, `insertAnchorOnSegment`, `deleteAnchorsAt`, `openSubpathAt`, `segmentAt`, `anchorsInRect`, `anchorAt`, `anchorCount`, `locateAnchor`, `flatAnchorIndex`, with `AnchorSet`, `AnchorRect`, and `SegmentHit`), beside `pathInWorld`, `pathInPoseFrame`, `worldEditToStorage`, and `PathInWorldPose`. `nearestPathAnchor`, `reverseAnchors`, and `PathAnchorHit` are exported here; they were not exports of `@weasel-js/core` before.
  
  text: `textToPath`, `textToPathsByPaint`, `loadTextOutlines`, and `TextOutlinesError` live here now, with `TextOutlineSource`, `TextNodeSource`, `TextPaintPath`, `TextToPathOptions`, and `TextOutlinesFailure`. `SYNTHETIC_ITALIC_RADIANS`, the lean a faked italic takes, is exported here; it was not an export of `@weasel-js/core` before.
  
  `@weasel-js/core` still exports every name it did before.
- 1837952: Adds API: `pathDividePieces` and `pathCropPieces` in `@weasel-js/geom/booleans`, which return each result path as a `BooleanPiece` with the `sources` it came from: the indices of the inputs covering a Divide region, ascending, and the one input a Crop piece was clipped from. `pathDivide` and `pathCrop` return the same paths in the same order and are now those pieces without their sources.
- 126116b: A clip can hold a path. `toClip` used to throw on a key whose value has a typed array in it, which is every `Path`. It now writes each one as its type's tag and its numbers, `{ __ta: 'f32', data: [...] }`, at any depth of the value, and `bindClip` makes it the typed array again, so a track tweening a path-shaped pose goes through `JSON.stringify` and `JSON.parse` and back. An event's `data` is passed as written, as before.
  
  Changed behavior: `bindClip` now copies each key's value where it used to share it with the clip, so a plain object in a key's value that has `__ta` and `data` members of that shape is read as a typed array.
  
  Adds API in `@weasel-js/geom`, where the encoding lives: `tagTypedArrays(value)` and `reviveTypedArrays(value)` copy a value with its typed arrays tagged or made again, `typedArrayReplacer` is the first as a `JSON.stringify` replacer, and `tagTypedArray` and `untagTypedArray` do one array. Every number array type is covered: `Int8Array` through `Float64Array`, `Uint8ClampedArray` included. The types are `TaggedTypedArray`, `TypedArrayTag`, and `NumberTypedArray`.
- b260415: geom: `mat3`, the `GlMat3` type, and `viewToMat3` live here now, moved from core's renderer. `@weasel-js/core/renderer` still exports all three. `mat3` works on the nine-element column-major matrix a GL uniform takes; geom's `Mat3` type and its free functions (`identity`, `multiply`, `invert`) remain the six-number affine.
- 54174b6: Fixes: SVG import and export, the booleans, and the renderer's mesh cache disagreed with a path whose open subpaths no fill closes (`openFill: 'none'`, or `setDefaultOpenFill('none')`).
  
  - `parseSvg` stamps `openFill: 'close'` on a `<polyline>` or `<path>` with an open subpath, since SVG always closes one to fill it. Such a path now carries a field it did not, and keeps painting under a `'none'` default.
  - `serializeSvg` writes open subpaths no fill closes with `fill="none"`. A path mixing closed and open subpaths is written as a `<g>` of two `<path>`s, the group carrying the node's opacity, rotation, and metadata, so it reads back as a group of two.
  - `pathUnion`, `pathIntersect`, `pathSubtract`, `pathExclude`, `pathDivide`, and the slice cuts leave such an open subpath out of the region. This changes their result for a path that says `'none'`.
  - A mesh the renderer cached under one default rule is rebuilt after `setDefaultOpenFill` changes it, so the default no longer has to be set before the first paint.
  
  Adds API: `splitByClosure(path)` and `hasOpenSubpath(path)` in `@weasel-js/geom`, re-exported from `@weasel-js/core`.
- 4edad85: Fixes: a filled path with an open subpath painted and could not be clicked. `tessellate` and `pathSignedArea` closed the subpath, and `pointInPath`, `pathContainsRect`, `pathIntersectsRect`, and the polygon tests ignored it. All of them now ask the path.
  
  Adds API: `PolygonPath.openFill`, `'close'` (a fill closes an open subpath with a straight edge back to its start, as SVG and canvas do) or `'none'` (an open subpath never fills), and `setDefaultOpenFill(rule)` / `defaultOpenFill()` in `@weasel-js/geom` for a path that names neither; the default starts at `'close'`. `fillsOpenSubpaths(path)` is the one answer. Set the default before anything is painted: a mesh already built keeps the rule it was built under.
  
  Changes behavior: the filled-region hit tests now count an open subpath of three or more points as closed, so such a path is picked across the area its ends enclose. A node whose painter reports unfilled ink is still picked on its outline only. A marquee or lasso reads that ink too: it meets the open subpaths of a node painted with no fill only where it touches the stroke.
  
  Fixes: `editAnchorSet` returned a path with `fillRule: 'nonzero'` whatever the path it was given said. It, `reversePath`, `splitSubpaths`, the path transforms, the pen's continue and join, and the rig's skinned path now hand back a path with the fields of the one they were given. `anchorsToPath` takes that path as an optional third argument.
- 335f192: geom: the path anchor model and the small shape builders live here now. That is `pathToAnchors`, `anchorsToPath`, `countPathAnchors`, `isAnchorSmooth`, `nearestSegmentT`, and the `PenAnchor` type, plus `circlePath`, `squarePath`, `rectMarkerPath`, and `roundRectPath`. `@weasel-js/core` still exports every one of them. New from geom: `segmentEnds` and `isStraightSegment`.
- 7b9de2d: Adds API: `pathTrim` and `pathMerge` in `@weasel-js/geom/booleans`. `pathTrim(...paths)` removes from each path what the paths after it cover, so given back to front every piece is the part of its input left showing, and an input wholly hidden gives none. `pathMerge(paths, keyOf)` trims, then unites the pieces of the inputs `keyOf` gives the same key, which a caller keys by paint. Both return `BooleanPiece`s naming the inputs each piece came from. Uniting same-key pieces that do not touch into one path of several contours, where Illustrator's Merge leaves them apart, was an agent's judgment. No Boolean action runs either one yet.
- ea54a64: geom: the box-pose frame math lives here now: `poseFrameOf`, `poseFrameInverseOf`, `poseLinearOf`, `pathThroughPoseFrame`, `poseRotationOf`, and `rotatePathAround`, with the `PoseLinear` and `PoseRotation` types. They read a pose as plain numbers and need no scene. `@weasel-js/core` still exports every one of them.
- 955defa: geom: the screen-pixel helpers live here now: `pxExtent`, `scaleDelta`, `screenAngleOf`, `standoff`, `withinPxBox`, `withinPxRadius`, and `meanScale`, with the `Scale2` type. They take a view's scale as two numbers and need nothing else from core. `@weasel-js/core` still exports every one of them.
- 46fcc7e: Adds API: `TYPED_ARRAY_CONSTRUCTORS`, the constructor of each typed array `tagTypedArray` can write, under the tag it writes it by. `TypedArrayTag` is its keys and `NumberTypedArray` an instance of any of them, as before; the table they are read from is now exported with them.
- a297730: Fixes: a marquee or lasso in `intersect` mode drawn wholly inside a closed shape with no fill selected it, though a click there did not. A region now takes an unfilled shape only where it meets the outline or encloses it. This changes what a marquee selects: one drawn inside a stroke-only rect to reach the nodes within it no longer takes the rect too.
  
  Adds API: `polygonIntersectsPath(polygon, path, { filled: false })` in `@weasel-js/geom` reads a closed subpath as a line, and `regionTakes` takes a sixth argument, `filled`, a thunk asked only when the bounds cannot decide. Both default to filled.

## 1.9.4

### Patch Changes

- a843f5a: The cubic, quadratic, and spiro curve representations share one definition of their default handles and segment lookup. No behavior change.
- f66ec41: `composePath` and `decomposePath` took a polygon parent's origin from the smallest control-point coordinate instead of its bounds, so a child of a curved parent composed off from where `boundsOfPath` puts that parent (12.5 units for `M0 0 C-50 0 -50 100 0 100`). Both now use `boundsOfPath`.
- 1896646: A path whose drawing commands follow a `Z` with no `M` between (`M0 0 L10 0 L10 10 z l-10 0 l0 -10 z`, legal SVG for two triangles) was read four different wrong ways: `pointInPath` missed the second shape, `extractPolylines` and `tessellate` joined it onto the first as one contour, and `pathToMultiPolygon` dropped it from every boolean op. All four now open a new subpath at the pen, as SVG does. `forEachSegment` tells its visitor when a command opens a subpath this way, and `extractPolylines` no longer throws on a path with no opening `M`.
- ccf595e: `resolveEasing` kept every bezier easing it had ever resolved, so a curve editor dragging a handle grew the cache by an entry per pointer move for the life of the page. The cache now holds the 256 most recently added curves.
- 546fd8a: Curve flattening treated a Bezier whose control points sit on the line through its endpoints as flat, even when they lie past an end: `M0 0 Q200 0 100 0` reaches x = 133.3 but flattened to one segment ending at x = 100, so its stroke, hit test, and boolean geometry disagreed with `boundsOfPath`. Flatness is now measured to the chord segment, so such a curve is subdivided along its real extent.
- 310c9db: `nurbs.curvatureAt` was wrong at t = 0 and t = 1: the finite-difference stencil clamped onto the end sample and lost its second derivative, so a curvature comb's first and last teeth did not match the curve. The stencil now sits one step inside the ends.
- ad0b554: `pathFromD` built a path from data SVG treats as in error. A `d` string with no opening moveto (`L10 10 L20 0`) became a path with no `M`, and a command with too few arguments (`L 10`, or an arc whose flag is not 0 or 1) was dropped silently while later relative commands carried on from the wrong point. Data that does not begin with a moveto now builds an empty path, a malformed command ends the path before it, and both are reported through `onWarn`.
- 7da269f: `schneiderFit` measured a fit's error at evenly spaced curve parameters instead of the ones it had fitted each sample at, so samples spaced unevenly along a stroke (a fast move, then a slow one) read as badly fit and the curve was split far more than its tolerance asked for, down to one cubic per pair of samples. Four collinear samples at x = 0, 1, 2, and 100 now come back as the single cubic they are.
- f21325d: `splitBySegment.ts` keeps the knife and snip entry points, and its segment math, contour reading, crossing detection, loop tracing, region assembly, and cut-polyline handling each move into a module beside it. Nothing it computes or exports changes.
- bb5c5dc: `strokeHitTest` with a `slop` whose transform has no scale (a view mid-collapse) divided the pixel slop by zero and hit every path from any distance. It now hits nothing.
- 04caa20: `trimPolyline` emitted its first point twice when the start inset landed exactly on a vertex, leaving a zero-length segment at the head of the trimmed stroke.
- 9e51015: `splitPathBySegment`, `splitPathByPolyline`, and `snipPathByPolyline` scale their tolerances by the path's extent. A shape drawn in a very small coordinate space (0 to 0.001, say) had every cut piece discarded as negligible, so a knife cut returned `[]`, and a snip could merge two distinct crossings into none.
- 4d559ca: `isPlainObject` lives in `@weasel-js/registry` (core still exports it), and `@weasel-js/geom` exports a scalar `clamp(v, lo, hi)`. theme, prefs, labkit, and forge read plain objects through the one realm-safe test, so a `Date` or a `Map` no longer passes where they accept a record; ui's Slider and ResizeHandle, hud's loupe, and labkit's ZoomControl use geom's clamp. When its bounds cross, ResizeHandle now holds to `min` where it held to `max`. theme and prefs gain a dependency on registry, and ui's on geom moves from dev to runtime.
- 0cf2bf4: `strokeToPath(path, stroke)` returns the region a stroke covers as a fillable path: width, cap, join, miter limit, dash, alignment, per-vertex widths, and marker heads all included, with self-overlaps resolved. `trianglesToPath` in `@weasel-js/geom/booleans` is the union of a triangle mesh it is built on. Both are additions.
- 8953d33: `transformPath` keeps a rect a rect when the matrix's rotation and shear terms are within 1e-9 of zero, so a rect under a half turn or any composed map that is axis-aligned to rounding is no longer promoted to a polygon. `@weasel-js/svg` now transforms and measures paths with geom's `transformPath` and `boundsOfPath` in place of its own copies.
- 0d82f92: `View`, `ZOOM_FLOOR`, and a pure `normalizeZoom` live in `@weasel-js/geom`; routing and core re-export them under the names they had. `@weasel-js/loupe` depends on geom and no longer peers on core, so its framework-free model installs without core or React. routing gains a dependency on geom. loupe's model no longer logs core's dev warning for an invalid zoom factor; it still clamps it.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.1

### Patch Changes

- 7e72192: Add a `@weasel-js/geom/nd` subpath: the port-curve rule over plain number
  arrays, in any dimension.
  
  `PORT_REACH`, `portControls`, `portCurvePoints` and `cubicAt` take and return
  `readonly number[]`, so a tuple `[x, y, z]` passes as it is, with no conversion
  to `{ x, y, z }`. They are the same functions the root barrel and `./3d` wrap,
  so the three entries return the same numbers. `portCurvePoints` is new at this
  level. As in the other entries it leaves out the start point, and the 2D and 3D
  `portCurvePoints` now both call it.

## 1.8.0

No changes in this release.

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

### Patch Changes

- f457e7c: `arrayAdapter`'s marquee and lasso now take a node by its outline, as `sceneToAdapter`'s do, instead of by its bounding box. A marquee over the empty corner of a triangle, or past the tip of a rotated rect, no longer selects it, and `enclosed` lasso mode takes a shape the lasso fits around even when its box pokes out. A polygon pose is its own outline; any other pose is its rect, rotated by `rotation`. The new `silhouette` option supplies what the painters draw — pass `findShapeSilhouette` when the items are scene nodes. The descriptor's `intersectsRect` is no longer consulted.
  
  `@weasel-js/geom` now holds path hit-testing: `pointInPath`, `strokeHitTest`, `pathContainsPoint`, `pathContainsRect`, `pathIntersectsRect`, `pathContainsPolygon`, `pathIntersectsPolygon`, `polygonContainsPath` and `polygonIntersectsPath`. Core's exports of the same names are unchanged.
- 3d80c9f: Text can become path geometry. `textToPath(data, pose)` returns a text node's
  glyph outlines and decoration rules in world space, as one `'nonzero'`
  compound path whose filled region is their union. Glyphs keep the font's
  curves, and each glyph is re-wound so faces that disagree on winding still
  fill their overlaps. It works at any size, not only above the outline-tier
  threshold, and applies synthetic italic the way the renderer does. When some
  run has no outline geometry it throws a `TextOutlinesError` whose `reason` is
  `'no-outlines'`, `'outlines-loading'`, `'outlines-failed'` or
  `'synthetic-bold'`. Faux bold is refused rather than drawn at the regular
  weight, because a path has no distance field to thicken.
  `loadTextOutlines(data)` waits for the faces a text is set in.
  
  The new `createOutlines` action (Shift+Mod+O, group `'text'`, under the
  `paths` feature) replaces each selected text node with a path node in one
  undoable batch. Each path takes its text node's slot in the stacking order.
  Consumers publish a `CreateOutlinesAdapter` with `useCreateOutlinesAdapter`;
  its `createPathNode(path, sourceId)` carries the text's fill and stroke. The
  pure core is `applyCreateOutlines`, and the icon is `CreateOutlinesIcon`.
  
  Boolean ops take text operands: `BooleansAdapter` gains an optional
  `getTextSource(id)`, consulted when `getWorldPath` has no path. This change is
  additive, with one exception: `BooleanOpResult` has a new
  `{ kind: 'failed', reason: 'text-outlines' }` variant, and a text operand
  without outlines now leaves the scene untouched. Code that switches
  exhaustively over `BooleanOpResult` needs a case for it.
  
  Also new: `loadFontOutlines(family, variant?)` in `@weasel-js/font` (also
  re-exported from core) resolves once a registered face has loaded or failed.
  `@weasel-js/geom` adds `pathSignedArea` and `reversePath`.
- b2fd89a: geom adds `boxContainsBox(outer, inner)`, the edge-inclusive test for one box
  wholly holding another. Core's region hit test, labkit's `fracEncloses`,
  `fracContains` and drop-over-canvas check, and labkit's internal point bounds now
  go through geom's box functions instead of their own copies. labkit's `WorldRect`
  is now an alias of geom's `Rect`, which has the same shape. Badge's
  `ChamferedRect` base uses the shared `polygonSampler` rather than a copy of it.
- 4212d2d: The path data model, the pure math over it, and the easing curves moved from `@weasel-js/core` into `@weasel-js/geom`. Core re-exports every name it exported before, so code importing from `@weasel-js/core` or `@weasel-js/core/math` needs no change.
  
  `@weasel-js/geom` now exports `Path`, `PolygonPath`, `RectPath` and `PathFillRule`; the builders (`PathBuilder`, `rectPath`, `ellipsePath`, `polygonFromPoints` and the rest); `pathFromD`, `boundsOfPath`, `unionBoundsPath`, `translatePath`, `scalePathToBounds`, `transformPath`, `composePath`, `decomposePath`, `splitSubpaths`, `pointAlongPath`, `pathDistanceToPoint`, `splitCubicAtT`, `fitCubicThroughDeletion`, `cubicPointAt`, `schneiderFit` and the `Point` type; and every easing curve with `EASINGS`, `SPRING_PRESETS`, `cubicBezierEasing` and `resolveEasing`. Three subpaths are new or grow: `@weasel-js/geom/curves` (Bezier, NURBS and Spiro representations, `CURVE_REPS`), `@weasel-js/geom/tessellate` (`tessellate`, `extractPolylines`, `trimPolyline`, the `Mesh` type), and `@weasel-js/geom/booleans`, which adds `splitPathBySegment`, `splitPathByPolyline` and `snipPathByPolyline`. `earcut` is a new optional peer of geom, needed only by `./tessellate`.
  
  Breaking for direct `@weasel-js/geom` users: `GeomPath` and `GeomPolygonPath` are gone, replaced by `Path` and `PolygonPath`. Hit-testing and booleans now take the typed-array `Path` — `commands` a `Uint8Array`, `coords` a `Float32Array`, `fillRule` required — rather than any array-like.
- 63d0ece: Picking and selection chrome now hold their screen-pixel sizes exactly under
  non-uniform zoom, rotated nodes included. Before, both divided by the mean of
  the two axis scales, so at 4:1 a 4px pick slop was 8px on one axis and 2px on
  the other, and on a turned node the selection outline, handles and rotate
  badge were drawn as a rotated screen rectangle beside the parallelogram the
  node actually painted.
  
  - `<SceneCanvas>` picks within `pickTolerancePx` of a node measured on screen.
    `strokeHitTest` takes a `slop: { px, transform }` for this, and
    `shapeCoversPoint`'s `tolerance` accepts `{ px, scale }` alongside a world
    number.
  - The selection outline traces the node's projected corners, handles sit on
    them, and the rotate badge sits its `distance` in pixels off the top edge,
    along that edge's normal as it lands on screen. `rotationHandle` takes the
    view's `scale` to do this and now also returns the badge's screen `angle`;
    `standoff` (exported) is the placement both it and the grab
    region use.
  - A painted rotate badge is grabbable where it is drawn:
    `createRotationAffordance` takes `handle: { distancePx, hitRadiusPx }`, and
    `<SceneCanvas>` / `<CanvasView>` turn it on when the selection overlay
    paints one. An affordance `point` region takes a `standoff` for chrome that
    floats a fixed distance off an edge.
  - The rotate ring's minimum band, and its paint inset, are measured on screen
    for a turned target (`pxExtent` and `annulusSemiAxes` take a rotation).
  - Grid lines stay 1px on screen on both axes.
  - Resize handles on a turned target are grabbable across the turned square
    they are painted as, not a screen-aligned one. A `point` region takes
    `turned: true` for this; `pointRegionFrame` is the one placement the
    hit-test, the region's square paint and the debug hitbox all read, and
    `screenAngleOf` the one angle the overlay turns its handles by.
  - The `debug.slops` overlay draws the regions the hit-test walks — the same
    affordance list, each region's square from `pointRegionFrame` — instead of
    recomputing corner and anchor positions, so it now shows a custom
    `selectTool.handleHitRadius`, turned handles, and anchors on every selected
    path the hit-test offers them on.
  - The hitbox debug overlay draws a world circle as the ellipse it lands as, a
    rotated rect turned, and the new `polygon` `HitShape` a point region now
    records.
- dde2315: The slice tool moves into the kit as `useSliceTool`, and cuts click by click. Clicks place the cut one point at a time, with a live preview trailing to the pointer; Enter or a double-click cuts, Escape discards, Backspace takes back the last point, and a click on the first point closes the cut into a loop and cuts. A drag still cuts straight, and an Alt-drag along its trail. The tool registers `sliceAction` itself, so a consumer passes it `tools={{ slice }}` and publishes a `slice` dep, and no longer needs `actions={{ slice: sliceAction }}`. Additive.
  
  `splitPathByPolyline` now cuts out the region a loop in the cut encloses, instead of dropping the loop: a loop inside the fill becomes its own piece, taking any hole it surrounds, and leaves a hole in the piece around it. A closed cut counts as a loop, or, where it crosses the boundary, is cut as the chords it makes. A cut with a loop in it now returns one more piece than it did.

## 1.7.0

### Patch Changes

- ad0378f: geom gains nearest-point queries and de Casteljau splitting. `nearestOnLine`, `nearestOnQuadratic` and `nearestOnCubic` return the nearest point to a probe with its `t` and distance; `nearestOnPath` does the same over a whole command stream, closing edges included, and says which command's segment it landed on. `splitLineAt`, `splitQuadraticAt` and `splitCubicAt` split a segment at `t` into two that trace it exactly, and `quadraticEvalAt` joins `cubicEvalAt`. Core's `pathDistanceToPoint`, `splitCubicAtT` and the anchor editor's nearest-segment search now run on these, so curve distances in picking are exact rather than read off a 16-sample polyline.
- da20f95: `forEachSegment` throws on a command code `PATH_COMMANDS` does not declare, instead of carrying on with the coord stream misaligned from that command onward. The visitor still sees the code first, so a caller's own error message wins.

## 1.6.1

No changes in this release.

## 1.6.0

## 1.5.2

### Patch Changes

- 24a2dae: Close the places where two tiers spelled one concept differently.
  
  **A fixed pan bug.** `viewport.dragPan` fell back from `drag.screenDelta` to
  the world `drag.delta` and then divided by the zoom anyway, panning at
  1/scale² for any event source that supplies no `clientX`/`clientY` — which is
  every synthesized `InputEvent`, since those fields are optional. It now
  reconstructs the client delta exactly, by undoing each end of the world delta
  against the view that produced it.
  
  **Breaking, renames.** `ClickEvent`, `DoubleClickEvent` and `ContextMenuEvent`
  carry their world point as `x`/`y`, matching every other kind in `InputEvent`;
  `worldX`/`worldY` are gone, and a consumer who set `x`/`y` no longer silently
  lands at the origin. All three now also carry `clientX`/`clientY`, so a
  context-menu action can finally read `ctx.screen` — the case that surface was
  added for. The renderer's `Mat3` is `GlMat3`, freeing `Mat3` to mean geom's
  affine in a file that imports from both. `translatePolygonInPlace` is
  gone: it was the one sanctioned writer into a committed path's coord buffer,
  documented as overlay-only, and nothing called it. `@weasel-js/font` exports `FontStyle`
  in place of `OutlineFontStyle`. `@weasel-js/labkit` no longer exports
  `useOrbit`, `OrbitView`, `Vec3` or their helpers: `@weasel-js/kernel3d` owns
  the orbit camera and `@weasel-js/geom/3d` owns `Vec3`. `ToolCtx.screenPoint`
  was declared and never written by anything; it is gone.
  
  **Breaking, types narrowed.** geom's `Mat3` and `Box` are readonly tuples,
  matching the reason `geom/3d` already gives for its own. `History.entries()`
  returns `readonly` arrays, which is what its docstring always asked callers to
  assume.
  
  **One type where there were two.** `@weasel-js/svg`'s `Matrix` is geom's
  `Mat3`, and its duplicate `multiply` is geom's; `SvgStroke.width` is
  `ScreenLength` rather than that union written out again. `kernel3d`'s
  `ViewportRect` is `ScreenBox` — one rectangle spelling instead of `w`/`h`
  beside `width`/`height` eight lines apart. The renderer's `View` is routing's.
  Core's `Vec2` is routing's `Point2`, and `Pt` is gone from the barrel.
  
  **Additions.** `oklchDegToHex` / `hexToOklchDeg` / `OklchDeg` in
  `@weasel-js/paint` — the degrees-and-hex form `@weasel-js/ui` and
  `@weasel-js/theme` had each built for themselves. `srgbFloatToOklab`, for
  callers holding 0..1 floats; feeding those to `srgbU8ToOklab` truncated where
  paint's own internal conversion rounds. `mat3.toAffine` / `mat3.fromAffine`
  name the repack between the GL layout and geom's.
  
  **Corrections.** `RECT_POSE_DESCRIPTOR` implements `getRotation`, so a pose it
  rotated no longer reports itself unrotated to `useResize` and to diagram's port
  placement. `ToolDef.capabilities` is documented as reaching
  `Tool.eligibility.capabilities`, which is where it actually goes — following
  the old text gave `undefined`, and `eligibleForMode` turns that into a tool
  that vanishes from every mode. `MultitouchEvent.centroid` is documented as
  canvas-local, which is what the dispatcher hands over. `drag.points` is a
  snapshot on `onEnd` rather than the dispatcher's live accumulator.
  
  `tsconfig.json` now typechecks `packages/routing`, `cursor`, `bidi` and
  `loupe`, which it had never included.
- 8ffd746: State the port-curve rule once, in `@weasel-js/geom`.
  
  A routed edge leaves a port along its normal and arrives at the next against
  that port's normal, with the controls reaching 0.4 of the straight-line
  distance. That rule lived inside `@weasel-js/diagram`'s `bezier` router with
  its reach constant module-private, so a 3D consumer had no way to share even
  the number.
  
  It is now `portControls` / `portCurvePoints` / `PORT_REACH`, exported from
  both `@weasel-js/geom` and `@weasel-js/geom/3d`. One implementation over loose
  components sits behind both, so the two dimensions cannot disagree: every
  operation in it is closed on the plane z = 0, and a planar problem answered
  through the 3D entry returns the same numbers, not an approximation. Each
  barrel wraps it in its own tier's currency — scalars for 2D, matching
  `cubicEvalAt`, and `Vec3` for 3D.
  
  `bezier` is unchanged in behavior; it calls through. `@weasel-js/diagram` now
  declares the `@weasel-js/geom` peer it had been importing without.
  
  Also moves `Vec2`'s declaration out of `core/geometry/polygonHitTestRect.ts`,
  a polygon-versus-rect hit-testing helper it had been an incidental local in,
  into `core/geometry/vec2.ts`. No API change — the barrel exports the same
  type from a place you would look for it.
- ad6c351: Give `Vec3` named fields, so both dimensions say `p.x`.
  
  `@weasel-js/geom`'s 2D tier has no point struct on purpose — it passes loose
  components so the f32-relative epsilon policy has nothing between it and the
  numbers — and `core` wraps those in `Vec2` at the API tier, where a call site
  reads better with names. `geom/3d` had to pack, since loose scalars stop
  working at four and sixteen components, but it packed into a tuple, and
  `@weasel-js/kernel3d` then re-exported that kernel type at its own public
  surface: `Pose3.position` and `Camera3d.target` were both `Vec3`.
  
  So at the position a consumer actually handles, 2D said `pose.x` and 3D said
  `pose3.position[0]`. Packing was forced; the tuple was not.
  
  `Vec3` is now `{ readonly x, readonly y, readonly z }`. The fields are readonly
  because the tuple's immutability was load-bearing: a pose in a history snapshot
  must not be writable through the value handed to a renderer. `Quat` stays a
  tuple — it is not a point, and `[x, y, z, w]` is the layout three.js and
  glMatrix both use.
  
  Breaking for anyone indexing a `Vec3`, which is why it is worth doing while the
  type is a week old.

## 1.5.1

## 1.5.0

### Patch Changes

- 7586835: `@weasel-js/geom` is now the single definition of the geometry both packages
  were carrying, and `@weasel-js/core` imports it.
  
  Two of core's command-stream walks had the pen wrong after a `Z`: `boundsOfPath`
  measured a following curve from the last point drawn rather than the subpath
  start, and `extractPolylines` flattened one from there. Both are fixed by
  `forEachSegment`, which now returns the pen where SVG says `Z` leaves it, and
  which also reports the command index and stops when its visitor returns `false`
  — the three things core's own walks needed. Ten walks, six Bernstein
  evaluations, an even-odd ray cast and four rect-corner literals now go through
  geom.
  
  `pathPoseDescriptor.remapBounds` scaled a zero-extent source axis by `0`, which
  collapsed a flat path onto the destination origin and left a transform that
  could not be inverted. It uses geom's `boxToBox`, which translates that axis, as
  `scalePathToBounds` already did.
  
  Moved into geom so core no longer keeps a second copy: bezier flattening
  (`flattenQuadratic` and both arc-length variants included) and `pathCrop`.
  geom's boolean adapter picks up core's ring nesting, which pre-tests bounding
  boxes and votes over three sample vertices where geom probed one — a hole
  sharing a vertex with its container was misclassified.
  
  `rectToContour` now emits the four corners with the closing edge implicit,
  matching what `pointInPolygon` documents and what every call site wants. The
  repeated first vertex it used to emit is a zero-length closing segment for
  anything that strokes the result.
- 2f1ddd0: `@weasel-js/kernel3d` is a new package: poses, an orbit camera, ray picking and screen-projected chrome geometry over core's scene graph and dispatcher. It hosts a renderer rather than owning one — a consumer brings its own and the kernel hands it poses — and it takes core as a peer, the same tier `svg`, `diagram` and `loupe` sit in.
  
  Core took no diff for it. `Scene` is generic over its pose and holds a `Pose3` with no adapter; a 3D host passes the dispatcher an identity `clientToWorld` so `ctx.world` stays two numbers and each dep rebuilds the ray from the camera it closes over; tools transfer untouched. The two things that do not transfer are stated rather than guessed: `ViewApi` has no orientation, so the kernel declares a `camera3d` dep of its own, and `PoseDescriptor.remapBounds`/`fromBounds` throw, because a screen rectangle does not name a 3D pose without a depth.
  
  `@weasel-js/geom` gains a `./3d` subpath — vectors, quaternions, 4x4 matrices, ray/AABB and ray/plane intersection, and `transformAabb`. Dependency-free like the rest of the package, and immutable tuples rather than classes, so a pose survives `structuredClone` with its methods intact because it never had any.
  
  Two corrections to code promoted out of the 3D lab. `projectAabbToScreen` now clips each of the box's twelve edges against the near plane instead of dropping the corners behind it; the old behaviour reported a box too small for anything straddling the near plane, and reported almost nothing for a solid the camera sits inside. And the seam that says how big a node is now asks for its world box rather than a local one to transform: a sphere's box is the same under every rotation, and no transform of a local box reproduces that.
  
  `sceneFromJSON`'s `options` argument is now optional. Every field in it already was, so the natural one-argument call did not compile.
  
  Also new: a test that a quaternion pose survives `toJSON` and `sceneFromJSON` with its rotation intact. The claim that `Scene` is dimension-neutral had only ever been run against `setPose` and undo.
- aa45d32: `@weasel-js/geom/3d` now judges singularity the way the 2D kernel does: against the matrix's own scale, never against an absolute floor.
  
  - `invert` on a 4x4 compares the determinant with the product of the four column lengths. A uniformly tiny matrix, such as a scale of `1e-4`, now inverts; so does a projection with a very small near plane. A large matrix whose determinant is only rounding now returns `null`, and so does a matrix holding `NaN`, which used to come back as a matrix of `NaN`s.
  - `normalize` keeps the direction of any vector with a finite, non-zero length. It used to return the zero vector below a length of `1e-9`, which collapsed `lookAt` for a camera less than `1e-9` from its target.
  - `lookAt` returns a singular matrix when `up` is parallel to the view to within rounding, as it already did when exactly parallel.
  - `transformPoint` always divides by w. It used to skip the division below `|w| < 1e-9`, so a camera with a far plane beyond about `1e9` cast rays in the wrong direction.
  - `intersectRayAabb` and `intersectRayPlane` accept a direction of any length. A ray counts as parallel to a plane only to within rounding of its own length.
  - `EPS3` is removed. Nothing in the subpath uses an absolute tolerance any more. This is a breaking change for anything that imported it.
  
  In `@weasel-js/kernel3d`, `rayThroughScreenPoint` now returns `null` when the view-projection has no inverse or the pane has no area. It used to return a made-up ray from the eye straight down -z. This is a type-level breaking change. The built-in deps handle `null`: `createNodeAtPoint` picks nothing, `createInsert` inserts nothing, and the pose descriptor's `translate` keeps dragging through the last camera that did cast a ray. `projectAabbToScreen` no longer drops points closer to the eye than `1e-9`, so a scene at a tiny scale projects the same as it does at unit scale.

## 1.4.4

## 1.4.3

## 1.4.2

## 1.4.1

## 1.4.0

### Patch Changes

- a7fa697: Add an anchored-placement solver and keep HUD windows on their host.
  
  `@weasel-js/geom` gains `placeRect` and `clampRectWithin`. `placeRect` resolves an
  overlay against an anchor: it picks a side, flips to the opposite one when the
  preferred side has no room, and slides along the alignment axis to stay inside a
  boundary. `clampRectWithin` is the containment half on its own — move a rect the
  shortest distance that puts it inside a boundary, keeping its size. Both are pure
  and take an explicit boundary rect, so a boundary that does not start at the
  origin resolves correctly.
  
  A HUD window could previously be dragged fully off its host with no way to
  recover it: `createWindow` clamped size but never position. Move drags and
  `setBounds` now keep the window on the host. Resize drags are deliberately left
  alone, so pulling an edge past the host does not fight the gesture.
  
  `@weasel-js/core` gains `hostAnchorRect`, `hostAnchorCss` and `useHostAnchor`,
  which hold a fixed-position panel against a host element's corner and keep it
  inside the viewport. The corner is an alignment per axis rather than a fixed
  one, and `useHostAnchor` takes a function that resolves the host, so a host held
  in a ref and one found by selector work the same way.
  
  `hostAnchorCss` pins whichever edges the alignment names. That is not cosmetic:
  a panel whose width tracks its content holds the anchored edge still and grows
  away from it, so pinning the wrong edge makes the anchored corner drift on every
  content change.
  
  Four places were carrying their own copy of that anchor math and now share this
  one — `CursorCoordsHud`, `PickHud`, `ModalityHud`, and WeaselDraw's
  `DispatchTracePanel`, which anchors the opposite corner. None of the four
  clamped, so a panel could hang off the edge when the host was scrolled or the
  panel was tall.

## 1.3.0

### Patch Changes

- 2621cbf: polygon-clipping is an optional peer of the ./booleans subpath, not a dependency
  
  geom's description promises a "dependency-free core; polygon booleans in the
  ./booleans subpath", and `booleans/index.ts` says the split exists "so the core
  stays `deps: {}`". The subpath split delivered that for the *import* graph only:
  `polygon-clipping` sat in `dependencies`, so every consumer installed it and its
  own two transitive deps — roughly half a megabyte — whether or not they ever
  imported the subpath that uses it.
  
  It reaches consumers through `@weasel-js/text`, which needs one type from geom
  (`Rect`, in `measure/lineBoxes.ts`) and none of its runtime. Nothing on that
  path can bundle the clipper, so it was pure install weight.
  
  **Anyone importing `@weasel-js/geom/booleans` must now install
  `polygon-clipping` themselves.** It is declared as an optional peer, so npm no
  longer installs it automatically and the subpath is the only thing that breaks
  without it. `@weasel-js/core` declares its own copy and is unaffected.
- 3386d64: Path command opcodes derive from one table
  
  `M`/`L`/`C`/`Q`/`Z` and their coordinate counts were declared five times —
  once in core, once in `@weasel-js/geom`, and three more as `COORD_COUNT`
  literals in the path transform, pose-rotation and pose-descriptor walkers. They
  agreed, and nothing held them to each other: a sixth opcode desynchronizes two
  packages' reading of the same `Uint8Array` with no exception and no type error,
  and every walker misparses the coordinate stream from that command on.
  
  `PATH_COMMANDS` in `@weasel-js/geom` is now the table. `PATH_M`…`PATH_Z`,
  `PATH_CMD_LENGTHS` and the new `pathCommandCoordCount` all derive from it, and
  core re-exports them by name, so the opcode constants keep their names, values
  and literal types. The three walkers moved onto `forEachSegment` rather than
  onto the accessor alone — they were duplicating the coordinate-cursor advance
  as well as the length, and the cursor is the half that actually misreads.
  
  Eight further files switch on these opcodes with inline literals. Five throw on
  an unknown code; three — the path boolean adapter, the anchor-editing geometry,
  and geom's own boolean adapter — have no `default` arm and would silently stop
  advancing. Left as-is; they need per-command semantics, not one walker.
- 84db1f6: Close four gaps that produced wrong answers with no error
  
  Three path walkers — `pathToMultiPolygon` in core and in `@weasel-js/geom`, and
  `enumerateAnchors` behind the bezier-edit overlay — handled M/L/C/Q/Z with no
  `default:` arm, so a command code they did not know fell out of the switch
  without advancing the coordinate cursor and every segment after it read the
  wrong floats. They now throw, matching the six sibling walkers. This is a
  behavior change for anyone feeding these a path built with an opcode outside
  `PATH_COMMANDS`: what used to come back subtly wrong now raises.
  
  A `<CanvasView>` built its affordance hit-test without a device profile, so a
  nested view resolved fine-pointer radii even under a coarse pointer — 8px grab
  zones against the 14px chrome the surface paints. It reads the profile
  `<SceneCanvas>` publishes.
  
  `moveGestureAdapter`'s `insertNode` took no `index`, and the adapter carried
  neither `getChildren` nor `setChildOrder`, so the sibling slot a delete op
  records had nowhere to land: undoing a delete through the move pipeline
  appended the node to the end of its parent instead of putting it back where it
  was. All three are there now.
  
  The dev inspector's gesture panel formatted bindings with a private formatter
  that reported only modifiers set to `true`. The `ingest` action marks every
  modifier `'optional'`, so its drop and paste bindings rendered blank and the
  action was invisible on both gestures. Both of the panel's plain-text
  formatters now go through the kit's `routesForSpec`.

## 1.2.0

## 1.1.0

## 1.0.4

### Patch Changes

- bd42540: Fixes seven correctness faults found by review of the pure-logic packages.

  **geom.** `pathToMultiPolygon` handed every ring to `polygon-clipping` as its
  own polygon, and the polygons of a MultiPolygon are unioned — so a path with
  holes arrived at the clipper solid, and the path's `fillRule` was never read at
  all. Rings are now grouped into outer + hole polygons by containment, under
  either fill rule. `flattenCubic` could not terminate on a non-finite control
  point or a non-positive tolerance; it now treats a non-finite deviation as flat
  and caps subdivision at 16 levels, which is far beyond what any terminating
  call reaches, so flattened geometry is unchanged. `approxEq` called every
  finite number equal to an infinity while calling two identical infinities
  unequal. `invert` judged the determinant against an absolute epsilon, rejecting
  a well-conditioned uniform 1e-7 scale while accepting a large matrix whose
  determinant is pure cancellation; the test is now relative to the squared
  column norms, and a non-finite matrix returns null instead of NaNs.

  **history.** Coalescing merged into whatever entry the undo stack left on top,
  so an edit made after an undo could rewrite an older entry in place — leaving
  one entry, still under the older label, that a single undo stepped past. A
  merge target is now the entry the last push created and nothing else.
  `resumeJournal` ignored which journal was active, letting two journals write to
  the same adapter with independent inner histories; it now refuses while another
  is active.

  **gestures.** `parseRoute` fills an omitted arg slot with the `'*'` wildcard for
  gestures whose descriptor declares no default. `formatRoute` re-emitted it
  (`[*:*] drop` came back as `[*:*] drop(*)`, so format ∘ parse was not
  idempotent) and `describeRoute` printed it literally ("the user drops \* content
  onto the canvas"). Both now treat it as the wildcard it is. `LongPressEvent` and
  `LongPressSpec` — the one arm of the public `InputEvent` / `GestureSpec` unions
  the barrel never named — are exported.

## 1.0.3

### Patch Changes

- 514c34a: Document every public export at its definition site

  A JSDoc string now sits on each symbol reachable through a package's published
  entry points, in every package except `@weasel-js/ui`. Documentation only — no
  export was added, removed, renamed or reordered, and no behavior changed.

  `npm run audit:jsdoc` enumerates the public exports and reports which lack a
  docstring, so the claim can be re-derived rather than trusted.

## 1.0.2

## 1.0.1

## 1.0.0

## 0.8.0

## 0.7.2

### Patch Changes

- 8bc719a: Every package now declares `engines.node: ">=22"`, up from `">=20"`. Node 20
  reached end of life on 2026-04-30, so the old floor advertised support for a
  runtime that no longer receives security patches — a claim in each published
  tarball that had quietly stopped being true. `@weasel-js/labkit` had no `engines`
  field at all and now matches its siblings.

  Nothing in the kit required a Node 20 feature, so this changes what is promised
  rather than what runs. CI tests both ends of the range: the 22 floor and the 24
  Active LTS the release and docs workflows build on.

## 0.7.1

## 0.7.0

## 0.6.0

## 0.5.1

## 0.5.0
