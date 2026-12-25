## Fixed labels can leave cached dodge positions stale
- where: packages/diagram/src/labels/specLabels.ts:54 (keyOf)
- scenario: Feed the same placer specs with a dodge:false label whose placed station changes from 0.2 to 0.8. Other labels reuse positions computed around the old station even though placeLabels uses the fixed label's placed station as an obstacle.
- evidence: read
- severity: medium
- size: line
- cause: cache key omits fixed-label position
- confidence: sure

## Deleting an edge label can leave its neighbor displaced
- where: packages/diagram/src/labels/install.ts:155 (movingOf)
- scenario: Give one connector two labels with the same preference so the second dodges the first. Delete only the first label. The connector has not changed, the removed label is neither a shape nor a route, and its former box is unavailable, so the second label never returns to its now-clear preference.
- evidence: read
- severity: medium
- size: function
- cause: previous label footprints are untracked
- confidence: sure

## Flipping an inset label drops its endpoint clearance
- where: packages/diagram/src/labels/place.ts:140 (candidatesOf)
- scenario: A start label with positive inset and offset on a horizontal edge has an obstacle on its preferred side. The opposite-side candidate is evaluated at fraction zero with no inset. It can collide with the source shape even when the same inset on the opposite side is clear.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/labels/station.ts
- size: design
- cause: dodged stations cannot preserve endpoint inset
- confidence: sure

## Live text fitting resizes locked edge labels
- where: packages/diagram/src/labels/fit.ts:43 (labelFitOps)
- scenario: A host updates the text of a label on a locked layer. With live placement installed, the data edit generates a fit pose write and uses that size for collision tests. The direct fitting path skips locked labels and placement itself treats them as fixed.
- evidence: read
- severity: medium
- size: line
- cause: missing lock check in edit-pass fitting
- confidence: sure

## Repeated layout passes consume a one-shot pin list
- where: packages/diagram/src/layout.ts:240 (untilSettled)
- scenario: Pass a generator yielding one pinned id and use a layout that moves other nodes on its first pass, such as force on a scattered graph. The first pass consumes the generator; later passes see no option pin and can move the pinned node.
- evidence: read
- severity: medium
- size: line
- cause: reiterated single-use iterable
- confidence: sure

## An explicit child destination at its current world position is lost when its parent moves
- where: packages/diagram/src/layoutAction.ts:153 (layoutPoses)
- scenario: A custom layout result moves a parent right and gives its child the child's original world position. The child has already inherited the parent move, but its zero delta against the document pose skips rebasing, so it rides along despite its explicit destination.
- evidence: read
- severity: medium
- size: function
- cause: early exit compares against the document instead of the decided frame
- confidence: sure

## An async layout can accept a plan computed before a node was pinned
- where: packages/diagram/src/livePlan.ts:33 (sameGraph)
- scenario: Start a delayed planner, then pin a participant through its diagram trait while leaving its box untouched. The completed plan passes validation and eases the pinned participant to the old target. A plan made from the current graph would leave it fixed.
- evidence: read
- severity: medium
- size: function
- cause: stale-plan check omits node pin state
- confidence: sure

## Replacing a connector with another between the same endpoints does not reheat a live run
- where: packages/diagram/src/livePlan.ts:18 (shapeOf)
- scenario: In one scene batch remove an edge and insert a new edge with the same endpoints. The graph signature is unchanged. The in-flight plan still targets the deleted edge id, and the new connector receives none of its planned route.
- evidence: read
- severity: medium
- size: line
- cause: reheat signature omits edge identity
- confidence: sure

## Eased routes use local poses as world-space endpoint positions
- where: packages/diagram/src/live.ts:177 (useLiveLayout)
- scenario: Animate a routed diagram whose moving endpoint is inside a translated group. layoutPoses produces the endpoint's rebased local pose, which is passed verbatim in place of the rendered dependency pose. The route preview aims at the local coordinates and jumps to the world endpoint on commit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/liveRoutes.ts
- size: function
- cause: route preview substitutes a pose in the wrong frame
- confidence: sure

## Removing an eased route with a missing dependency interpolates against undefined
- where: packages/diagram/src/liveRoutes.ts:142 (easedPaths)
- scenario: Draw a removal easing with old waypoints at intermediate progress after an endpoint has disappeared. With graph reheating disabled, the easing can remain active. The missing dependency selects an empty target, then interpolation indexes it once per old waypoint and throws.
- evidence: read
- severity: medium
- size: line
- cause: missing-end fallback supplies too few points
- confidence: sure

## Dragging a statically pinned force body overwrites its fixed coordinates
- where: packages/diagram/src/liveProducers.ts:86 (forceProducer)
- scenario: Drag a node marked pinned in the diagram trait and cancel the drag while the relaxation is active. The force body retains the last drag position in fx and fy after the override disappears because the persistent pin skips the release branch. The run can then publish and commit that canceled position.
- evidence: read
- severity: medium
- size: function
- cause: transient drag coordinates overwrite persistent pin coordinates
- confidence: sure

## Files read

packages/diagram/src/labelTrait.ts
packages/diagram/src/labels/fit.ts
packages/diagram/src/labels/install.ts
packages/diagram/src/labels/labels.bench.ts
packages/diagram/src/labels/place.ts
packages/diagram/src/labels/specLabels.ts
packages/diagram/src/labels/station.ts
packages/diagram/src/labels/useLabelPlacement.ts
packages/diagram/src/layered.ts
packages/diagram/src/layout.entry.ts
packages/diagram/src/layout.ts
packages/diagram/src/layoutAction.ts
packages/diagram/src/layoutFixture.ts
packages/diagram/src/layoutFrame.ts
packages/diagram/src/live.ts
packages/diagram/src/liveFixture.ts
packages/diagram/src/livePlan.ts
packages/diagram/src/liveProducers.ts
packages/diagram/src/liveRoutes.ts

<!-- done: 11 findings, files read: 19 -->
