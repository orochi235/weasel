## Deleting a label leaves its neighbors displaced
- where: packages/diagram/src/labels/install.ts:134 (changesOf)
- scenario: Two labels have overlapping preferred boxes, so one has dodged the other. Delete the label blocking the preferred box → no remaining label is marked moving, so the displaced label stays away from its now-clear preference.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: previous label boxes are absent from change tracking
- confidence: sure

## Spec placement reuses a result after a fixed label moves
- where: packages/diagram/src/labels/specLabels.ts:54 (keyOf)
- scenario: Call the same placer twice with a fixed label (dodge false) whose placed station changes from 0.2 to 0.5, over another label's preference → cached placement leaves the second label covered, while a fresh placer sees the new obstacle.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cache key omits the effective station of fixed labels
- confidence: sure

## Repeated layout passes exhaust a generator of pins
- where: packages/diagram/src/layout.ts:249 (untilSettled)
- scenario: Pass a generator yielding a pinned node ID to untilSettled with a layout that reads pinnedSet on each pass. When the first pass moves a neighbor, the next pass receives the exhausted iterator and may move the pinned node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: single-use iterable passed through multiple times
- confidence: sure

## Children are rebased against parent moves that locks later discard
- where: packages/diagram/src/layoutAction.ts:90 (layoutWrites)
- scenario: Apply a result with world targets for a locked frame and its writable child on another layer. The child is rebased against the frame's planned translation, then the frame's write is discarded → the child misses its world target by the discarded translation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock filtering follows local-pose calculation
- confidence: likely

## A child explicitly assigned its current world position still follows its moving parent
- where: packages/diagram/src/layoutAction.ts:153 (layoutPoses)
- scenario: A custom plan moves a group 100 units right and includes its child with the child's existing world position. The zero-delta check skips independently rebasing the child under the translated group → the child moves 100 units too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-delta check uses the original frame
- confidence: sure

## A solid reader's box method loses its receiver
- where: packages/diagram/src/layoutFrame.ts:69 (createSolidFrame)
- scenario: Give createSolidFrame a reader object whose box3 method reads a scale from this. frame.box(pose) works, but graph construction calls frame.box3(pose) with the frame as receiver → the scale is missing and the 3D bounds disagree with the planar bounds.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unbound method copied to another object
- confidence: sure

## Pending plans for the previous scene can start on a replacement scene
- where: packages/diagram/src/live.ts:210 (useLiveLayout)
- scenario: Start an async planner and switch the component to a second scene with matching node IDs, boxes and edges before the answer arrives. The graph comparison passes and the answer is installed on the current scene → the replacement receives the first scene's run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending request validity excludes scene identity
- confidence: sure

## A planner that throws synchronously bypasses onError
- where: packages/diagram/src/live.ts:204 (useLiveLayout)
- scenario: Start a LayoutPlanner whose synchronous plan method throws when its configuration cannot produce a layout. The error escapes start instead of reaching the supplied onError callback used for rejected plans.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure handling only covers promise rejection
- confidence: sure

## Replacing an edge with one between the same endpoints does not reheat the run
- where: packages/diagram/src/livePlan.ts:18 (shapeOf)
- scenario: During an eased layout, replace an edge in one batch with a new edge between the same nodes. The shape string stays identical, so reheatOnGraphChange leaves the run targeting the removed edge ID and the new connector receives no planned route.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: shape key excludes edge IDs
- confidence: sure

## Pinning a node while a plan is pending can still move it
- where: packages/diagram/src/livePlan.ts:33 (sameGraph)
- scenario: Ask an async planner to lay out an unpinned node, then set its diagram pinned trait while the plan is pending. Its bounds and edge keys remain equal, so the old answer starts and easedProducer moves the newly pinned node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plan validity excludes persistent pin state
- confidence: sure

## A persistently pinned force body keeps its last preview position after cancellation
- where: packages/diagram/src/liveProducers.ts:93 (forceProducer)
- scenario: Drag a diagram-pinned node during live force layout, then cancel the drag. The document restores its original position, but the simulation keeps fx and fy from the last drag preview, so neighboring bodies relax around a position the pinned node never reached in the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transient drag coordinates overwrite the persistent pin
- confidence: sure

## Eased connectors use child poses in the wrong coordinate space
- where: packages/diagram/src/live.ts:177 (useLiveLayout)
- scenario: Move a participant inside a translated frame during eased layout. layoutPoses returns the child's stored local pose, and eased.show passes it directly to the route dependency reader as the drawn pose → the connector endpoint is routed as if the frame's translation were absent.
- evidence: read
- severity: medium
- fix: packages/diagram/src/liveRoutes.ts
- size: function
- cause: stored pose passed to document-space routing
- confidence: sure

## Removing a route endpoint can throw while its waypoints are easing out
- where: packages/diagram/src/liveRoutes.ts:142 (easedPaths)
- scenario: Disable reheatOnGraphChange, start easing a connector from a bent route to a straight one, and delete an endpoint while leaving the connector. The missing dependency yields an empty target before the final frame, then lerpPoint receives undefined for each old waypoint and the run aborts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing endpoint creates an empty interpolation target
- confidence: sure

## The final route preview can cut a planned corner
- where: packages/diagram/src/liveRoutes.ts:111 (routeEasings)
- scenario: Ease from a route with four waypoints to one with three forming an L. Respreading to four evenly spaced points can omit the L's corner, so the preview at full progress cuts diagonally across it and the committed three-waypoint route restores the corner abruptly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: waypoint resampling omits interior vertices
- confidence: sure

## Live layout previews move nodes the commit will skip
- where: packages/diagram/src/live.ts:174 (useLiveLayout)
- scenario: Lock a participant's layer during a live layout. The next frame still publishes its planned pose because ctx.pinned tracks competing overrides, while usePoseRun skips locked writes at commit → the participant snaps back and routes may be committed for positions it never acquired.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview and route commit ignore scene locks
- confidence: sure

## Label placement misses obstacles moved through an ancestor
- where: packages/diagram/src/labels/install.ts:128 (changesOf)
- scenario: Translate a group frame so its diagram shape child covers an unrelated connector label, with the child retaining its stored local pose. Placement reads the child's new document box, but only the group ID changed and the child is ignored → the label keeps its covered station.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space invalidation uses only directly changed IDs
- confidence: sure

## A clear station can lose to a station covering another connector
- where: packages/diagram/src/labels/place.ts:176 (settle)
- scenario: A 40-unit-wide label with offset 9 covers one other connector at its preference. Put the same crossing through both offset choices there, with the next tried station clear 48 units away. Staying scores 10 while moving costs at least 48 → placement covers the other route despite trying a clear spot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: travel distance can outweigh avoiding a collision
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

<!-- done: 17 findings, files read: 19 -->
