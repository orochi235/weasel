## Flipping an endpoint label discards its inset
- where: packages/diagram/src/labels/place.ts:140 (candidatesOf)
- scenario: A start label with offset 9 and inset 12 is covered on its preferred side. The same-station flip is scored and stored at fraction zero, so the label jumps back to the endpoint instead of keeping its 12-unit inset and half-box clearance along the route when changing sides.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/labels/station.ts
- size: design
- cause: placed spots cannot carry a named end and its inset
- confidence: sure

## A label keeps its displaced station after the obstructing label is deleted
- where: packages/diagram/src/labels/install.ts:135 (changesOf)
- scenario: Two labels on the same connector overlap at their preference, so the second moves. Delete the first label alone. The removal has no saved label box and the deleted label is absent from the current reading, so the surviving label is never reconsidered for its newly clear preference.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: prior geometry tracks shapes and routes only
- confidence: sure

## The spec label placement cache ignores where fixed labels stand
- where: packages/diagram/src/labels/specLabels.ts:50 (keyOf)
- scenario: Call one placer with a label carrying both dodge false and a previously settled spot. Pass new specs with the same preferred fields but a changed settled spot for that fixed label. placeLabels uses that spot as an obstacle, yet the key is unchanged and nearby moving labels retain decisions made against the old box.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: placed excluded for stationary labels
- confidence: sure

## Live placement reads a hop's Bézier handles as route vertices
- where: packages/diagram/src/labels/install.ts:60 (runsOf)
- scenario: Run label placement with connector hops enabled on a line that crosses another. edgeDerivePath emits curve commands for the hop, which consume multiple coordinate pairs. runsOf advances by one pair per command, so the run includes control points as vertices and omits later coordinates, potentially losing the tail of the route and scoring label positions on the wrong geometry.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: command indices used as coordinate-pair indices
- confidence: sure

## Moving a parent can move a child away from its explicit layout target
- where: packages/diagram/src/layoutAction.ts:153 (layoutPoses)
- scenario: A consumer supplies a layout result placing a group 100 units to the right and explicitly placing its child at the child's current world top-left. The zero-delta shortcut skips rebasing the child in the moved group, so the child also moves 100 units right.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: zero delta measured against the old parent frame
- confidence: sure

## A live layout routes nested endpoints using local pose coordinates
- where: packages/diagram/src/liveRoutes.ts:164 (frameDeps)
- scenario: Move a connector endpoint inside a translated group during an eased layout. layoutPoses gives the preview in the endpoint's storage frame, but frameDeps puts it directly into the edge derivation's dependency pose. For a root-level connector the preview endpoint is displaced by the group's transform, then jumps when normal dependency resolution resumes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/live.ts
- size: function
- cause: local preview substituted for resolved dependency pose
- confidence: sure

## Replacing an edge with another between the same nodes leaves a running layout targeting the old edge
- where: packages/diagram/src/livePlan.ts:18 (shapeOf)
- scenario: Replace a connector in one edit batch with a new id and the same endpoints while an eased layout runs. The shape signature is identical, so the run does not reheat and its route writes still name the deleted edge. The new edge receives none of the planned routing.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: edge identity omitted from change signature
- confidence: sure

## An async plan can override changes to its inputs when node boxes stay the same
- where: packages/diagram/src/livePlan.ts:27 (sameGraph)
- scenario: While a planner runs, edit a layout-owned connector's waypoint positions. A seeded plan can use those positions to determine where the edge crosses each rank. The freshness check accepts the old answer because edge ids, ports and node boxes match, and the run can overwrite the route using the prior order.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: freshness check omits route geometry
- confidence: sure

## Removing an endpoint can throw while a route straightens
- where: packages/diagram/src/liveRoutes.ts:142 (easedPaths)
- scenario: Set reheatOnGraphChange to false and remove an endpoint while an edge with old waypoints is easing toward a plan with none. The edge can still be present with an unresolved dependency. Before the final frame, target becomes an empty array and interpolation passes undefined to lerpPoint instead of skipping the unresolved edge.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing dependencies create an empty interpolation target
- confidence: likely

## A pending live plan can run against a replacement scene
- where: packages/diagram/src/live.ts:209 (useLiveLayout)
- scenario: Start an async planner, then switch the mounted diagram component to a second scene loaded from the same document, with the same ids and boxes. The pending request survives the scene swap and sameGraph accepts the replacement. The first scene's request then starts a run and can commit into the second document.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: pending request lacks scene identity
- confidence: sure

## Later settling passes lose pins supplied as a generator
- where: packages/diagram/src/layout.ts:249 (untilSettled)
- scenario: Pass a generator yielding the selected pin ids through LayoutOptions.pin to a layout that reads pinnedSet and needs multiple passes. The first pass exhausts the iterable. The second reads an empty pin set and can move nodes the caller pinned.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: repeated consumption of a single-use iterable
- confidence: sure

## Removing a shape's diagram trait leaves its old obstacle in placement decisions
- where: packages/diagram/src/labels/install.ts:129 (changesOf)
- scenario: An overlapping shape pushes an edge label off its preferred station. Update the shape's data to remove the diagram trait while leaving the mark in the scene. The changed id is absent from the current shapes and is not a removal, so the old obstacle box never triggers reconsideration of the label.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: previous boxes only checked for current or deleted shapes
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

<!-- done: 12 findings, files read: 19 -->
