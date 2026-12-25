## Deleting a label leaves labels it displaced at their detours
- where: packages/diagram/src/labels/install.ts:159 (movingOf)
- scenario: Two labels prefer the same box and placement shifts the second. Delete the first label alone. The removed label has no entry in the retained shape or route maps and is absent from the current label boxes, so the second never gets a chance to return to its now-clear preference.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous label boxes are not retained
- confidence: sure

## A fixed label can change the cached obstacles without invalidating placement
- where: packages/diagram/src/labels/specLabels.ts:50 (keyOf)
- scenario: Pass specs containing a label with dodge false and a saved placed station, then change only that station while keeping dodge false. The fixed label renders at the new station, but the cached placement for neighboring labels still assumes its old box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cache omits placed even for fixed labels
- confidence: sure

## Live placement reads hop curves as a scrambled polyline
- where: packages/diagram/src/labels/install.ts:60 (runsOf)
- scenario: Enable connector hops and edit near a label on a route with a hop followed by a straight leg. The curve command consumes extra coordinate pairs, but the reader takes one pair per command, so it uses control points as vertices and can omit the final leg. Dodge decisions and placed fractions then use a different route from the one the label renders on.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labels/place.ts
- size: function
- cause: command index used as coordinate-pair index
- confidence: sure

## Live label fitting can issue a pose write for a locked label
- where: packages/diagram/src/labels/fit.ts:42 (labelFitOps)
- scenario: An edit batch changes label text and locks the label or its layer before the pass runs. The pass schedules a locked pose write and uses the proposed size for neighboring labels. The direct connector fit path skips the locked label and uses its existing size.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing lock check before staging fit
- confidence: likely

## A child explicitly placed at its current world position rides a moved parent
- where: packages/diagram/src/layoutAction.ts:153 (layoutPoses)
- scenario: Call applyLayout with a framed group moving 100 units right and its child explicitly targeted at the child's current world top-left. With zero document delta the child is skipped, so it rides the group instead of landing at the supplied world position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no-op check ignores the decided parent frame
- confidence: sure

## A filtered parent move leaves its child's pose rebased into the wrong frame
- where: packages/diagram/src/layoutAction.ts:87 (layoutWrites)
- scenario: Apply a result that names a locked group and an independently unlocked child, for example when the group is on a locked layer and the child on an unlocked layer. The child's target is converted using the group's proposed location, then the group write is filtered away. The child's committed world position misses its target by the discarded group delta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: filtering locks after local-pose conversion
- confidence: likely

## A one-shot pin iterable is consumed before later settlement passes
- where: packages/diagram/src/layout.ts:249 (untilSettled)
- scenario: Call untilSettled with a layout that calls pinnedSet and with pin supplied by a Set's values iterator. If pass one moves anything, pass two reads an exhausted iterator and can place the pinned node.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scanning the same Iterable on every pass
- confidence: sure

## A rejected synchronous planner bypasses onError
- where: packages/diagram/src/live.ts:204 (build)
- scenario: A planner computing immediately throws while validating an unsupported graph. Calling start propagates the exception and never calls the supplied onError. The identical failure from an asynchronous planner goes to onError.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: error handling covers promise rejection only
- confidence: sure

## An asynchronous result can move a participant pinned while planning
- where: packages/diagram/src/livePlan.ts:32 (sameGraph)
- scenario: Start an async plan for a movable node, then set its diagram trait to pinned while it stays in the same box. Topology and bounds still compare equal, so the old moves ease and commit despite the pin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: planner validity ignores node pins
- confidence: sure

## A pending planner can start against a replacement scene
- where: packages/diagram/src/live.ts:209 (build)
- scenario: Start an async layout and replace the scene prop with a different scene loaded from the same saved diagram before it resolves. Equal ids and bounds pass sameGraph, install reads the replacement scene from optsRef, and the previous scene's request starts moving the replacement document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request validity omits scene identity
- confidence: sure

## Replacing a connector under a new id leaves a live run targeting the old id
- where: packages/diagram/src/livePlan.ts:18 (shapeOf)
- scenario: In one scene edit replace a connector with another connector between the same two nodes during a run. The topology signature stays equal, so the run never reheats and its route plan still names the removed connector.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: graph change signature omits edge identity
- confidence: sure

## Route previews use nested endpoints' local poses as world poses
- where: packages/diagram/src/liveRoutes.ts:164 (frameDeps)
- scenario: Ease a route while its endpoint moves inside a translated group. layoutPoses returns a pose rebased into that group. The route derives directly from that local pose, so its preview endpoint misses the drawn node by the group's translation until commit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/live.ts
- size: function
- cause: local preview pose passed to world-space routing
- confidence: sure

## Resampling waypoint lists drops bends during route transitions
- where: packages/diagram/src/liveRoutes.ts:60 (respread)
- scenario: Ease a route with five old waypoints toward a new route with three unevenly spaced waypoints forming a sharp bend. Resampling the three to five evenly spaced points need not retain the middle bend. The final preview cuts that corner and snaps to the original three-waypoint geometry on commit. The same loss can occur at the beginning when the old list is shorter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arc-length resampling discards original vertices
- confidence: sure

## Live layouts show locked participants moving before they snap back
- where: packages/diagram/src/live.ts:174 (step)
- scenario: Run an eased layout on a graph that contains a shape on a locked layer. The step emits its preview pose because active overrides are the only pins consulted here. Core skips its pose at commit, so it snaps back while routes can still commit for the displaced layout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock enforced at commit but omitted from live planning and previews
- confidence: likely

## A declared force pin keeps its last temporary drag position in the simulation
- where: packages/diagram/src/liveProducers.ts:94 (forceProducer)
- scenario: Drag a participant that is pinned for layout, then cancel the drag during the live run. While held, the simulation overwrites its fixed coordinates. After release it leaves those coordinates intact because the participant is statically pinned, so neighbors keep reacting to the canceled drag position while the pinned node is drawn at its original position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: temporary fixed coordinates overwrite the static pin
- confidence: sure

## A same-station side flip drops an endpoint label's inset
- where: packages/diagram/src/labels/place.ts:137 (candidatesOf)
- scenario: On a horizontal connector, an inset start label is covered above the edge and has clear space just below at the same along-route position. Its opposite-side candidate is centered at the endpoint because it uses fraction zero and omits the inset. That can cover the source node, causing a longer slide or leaving the label at its obstructed preference.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/labels/station.ts
- size: design
- cause: placed spots cannot retain endpoint inset
- confidence: sure

## Changing a label's text can leave a neighbor stranded after it shrinks
- where: packages/diagram/src/labels/install.ts:159 (movingOf)
- scenario: A wide fixed label forces a neighboring label off its preference. Shorten the fixed label so its new box clears that preference. The dependency check sees only the new box and never reconsiders the displaced neighbor, even though the text edit uncovered its preferred spot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affected-label search uses resized boxes only
- confidence: sure

## A vertical connector can lose both adjacent placement candidates
- where: packages/diagram/src/labels/place.ts:141 (candidatesOf)
- scenario: Place a wide single-line label near the middle of a vertical connector. A shape covers its preferred box, but there is room to slide by the label's height. If the width exceeds the distance to either endpoint, both slide candidates are discarded and the placer leaves the covered position or only tries a side flip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: station spacing always uses horizontal extent
- confidence: sure

## A pending result survives an edit to routing geometry with unchanged node boxes
- where: packages/diagram/src/livePlan.ts:32 (sameGraph)
- scenario: While a planner is working, change the position of a named port in a node's port definitions without changing the port id or node box. The result passes validation and writes waypoints aimed at the old port geometry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: planner validity compares port names but omits port geometry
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

<!-- done: 19 findings, files read: 19 -->
