## The tree layout claims a shared child before reaching its first parent
- where: packages/diagram/src/tree.ts:66 (forestOf)
- scenario: A root points to a team and directly to a person, in that order, and the team also points to the person. With the team first in sibling order, the depth-first walk should put the person under the team. The eager claim puts the person beside the team at depth one.
- evidence: read
- severity: medium
- size: function
- cause: eager sibling claims
- confidence: sure

## Parallel motion along an avoidance handle pins a segment in place
- where: packages/diagram/src/waypointAction.ts:118 (waypointsAt)
- scenario: Drag the middle of a horizontal avoidance segment horizontally with snapping disabled. The perpendicular offset is zero, yet pinSegment adds waypoint constraints and the action commits them. The segment should stay automatic when it has slid zero distance.
- evidence: read
- severity: medium
- size: line
- cause: zero-motion guard checks both axes
- confidence: sure

## A route drag overwrites a newer route on the same edge
- where: packages/diagram/src/waypointAction.ts:174 (createRouteEditAction)
- scenario: Start dragging the first of two bends, then have a controlled DiagramView receive updated specs moving the second bend before pointer-up. The current edge still passes eligibility, but waypointsAt rebuilds the complete list from the press snapshot and sends the old second bend back to the consumer. The concurrent edit should survive or the stale gesture should be canceled.
- evidence: read
- severity: medium
- size: function
- cause: current route checked for existence only
- confidence: sure

## Removing the default self-loop bend emits an edit that cannot remove it
- where: packages/diagram/src/waypointLayer.ts:65 (routeStateOf)
- scenario: Select a straight self-edge whose ports and waypoints are automatic. The router supplies a synthetic corner, which the layer exposes as a removable vertex. Double-clicking it consumes the gesture and reports an empty waypoint array, after which the resolver generates the same corner. Removal should only be offered for a bend that can be removed.
- evidence: read
- severity: low
- fix: packages/diagram/src/routeCommands.ts
- size: function
- cause: synthetic stop treated as authored
- confidence: sure

## Double-clicking a straight orthogonal run can commit a route edit without removing a jog
- where: packages/diagram/src/waypoints.ts:196 (removeSegment)
- scenario: Place three collinear waypoints between two facing ports. The orthogonal router retains each stop and the handle layer exposes the middle segments. Double-click an interior segment with a successor that also does not meet a port. removeSegment calls dragSegment with a nonzero offset computed along the clicked segment, which dragSegment applies across the parallel successor and can introduce a detour on a previously straight route. The straightening command should decline where there is no jog.
- evidence: read
- severity: medium
- size: function
- cause: unverified neighboring segment axes
- confidence: sure

## Sliding the second visit to a bend reorders an avoidance route’s waypoints
- where: packages/diagram/src/waypoints.ts:168 (pinSegment)
- scenario: Pin a route that goes through the same corridor junction twice, with different authored stops between the visits. Slide a segment at the second visit. The lookup assigns the later stop to the first matching drawn index, and coordinate-based filtering can remove both occurrences when only the later one touches the edited segment. The pin should affect the stop occurrence on the selected segment and preserve the order of the others.
- evidence: read
- severity: medium
- size: function
- cause: stop matching ignores occurrence order
- confidence: sure

## Clearing authored stops can leave the old avoidance line visible
- where: packages/diagram/src/waypointAction.ts:49 (routedData)
- scenario: Use the exported route reset action with its default scene commit on an avoidance edge that has a cached obstacle detour through an authored stop but whose direct line is now unobstructed. The commit clears waypoints while preserving route. The avoid router can accept any cached detour that holds the new empty stop list, so the edge retains the old bends unless a separate routing pass replaces them. Reset should invalidate geometry computed for the old constraints.
- evidence: read
- severity: medium
- size: line
- cause: derived route retained after constraint edit
- confidence: likely

## Self-loops can fall back through the node despite having a usable port pair
- where: packages/diagram/src/selfLoop.ts:55 (selfLoop)
- scenario: Give a participant an east port, a northwest-facing port, and a southwest-facing port, and draw an automatic self-edge. The east port wins the first ranking, but neither diagonal passes its across filter. The two diagonal ports pass each other's across filter and could form a loop. Returning null instead leaves the edge resolver aiming both ends at the same node center.
- evidence: read
- severity: medium
- size: function
- cause: greedy selection of the first port
- confidence: sure

## A carried authored bend is reported as layout-owned geometry
- where: packages/diagram/src/sceneSync.ts:127 (changes)
- scenario: Use useSceneSync with waypointFollower and drag both ends of an edge whose DataEdge has explicit waypoints. The follower translates the authored points, but changes puts them in EdgeRoute, whose consumer stores them as routed. The original authored points still take precedence on a rebuild, discarding the translation. The reporting path needs to preserve the source of the edited waypoints.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts, packages/diagram/src/diagramViewProps.ts
- size: design
- cause: route reports lose waypoint ownership
- confidence: sure

## Files read

packages/diagram/src/rowStyle.ts
packages/diagram/src/sceneSync.ts
packages/diagram/src/selfLoop.ts
packages/diagram/src/shape.ts
packages/diagram/src/specWorld.ts
packages/diagram/src/stencil.ts
packages/diagram/src/stencilTool.ts
packages/diagram/src/subpaths.ts
packages/diagram/src/testing/dataClusters.ts
packages/diagram/src/trait.ts
packages/diagram/src/tree.ts
packages/diagram/src/types.ts
packages/diagram/src/unknownRefs.ts
packages/diagram/src/useFaceRemeasure.ts
packages/diagram/src/usePagesView.ts
packages/diagram/src/waypointAction.ts
packages/diagram/src/waypointFollower.ts
packages/diagram/src/waypointLayer.ts
packages/diagram/src/waypoints.ts
packages/diagram/src/worldWith.ts

<!-- done: 9 findings, files read: 20 -->
