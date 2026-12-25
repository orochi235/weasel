## A left container header that fills the box gets a bottom divider
- where: packages/diagram/src/shape.ts:117 (dividerPath)
- scenario: Shrink a side-header pool to its header width. headerBox clamps the strip to the full width, so the painter switches to a horizontal divider at the bottom even though the declared header is still on the left.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inferring header side from clamped width
- confidence: sure

## The forest can assign a node to a parent the depth-first walk reaches later
- where: packages/diagram/src/tree.ts:66 (forestOf)
- scenario: Lay out a decision graph with R → A, R → B, A → B and A first in the child order. A depth-first walk reaches B via A, but the layout claims B for R before visiting A and places B one rank too high.
- evidence: read
- severity: low
- fix:
- size: function
- cause: claiming every sibling before descending
- confidence: sure

## A drag parallel to a segment can rewrite its authored route
- where: packages/diagram/src/waypointAction.ts:118 (waypointsAt)
- scenario: Drag the middle bar of a horizontal orthogonal connector along its length with snapping disabled. The nonzero horizontal delta passes the early guard and dragSegment with zero offset serializes every drawn elbow as an authored waypoint. The connector should retain its original waypoint data when the bar never moves across its axis.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: checking pointer displacement before projecting onto the slide axis
- confidence: sure

## Layout reports use rigid composition for specs built with another composition
- where: packages/diagram/src/sceneSync.ts:86 (diagramLayoutOf)
- scenario: Build a diagram with a container and member under a composition that scales child positions with the parent. diagramScene stores the member in that composition's local coordinates, but diagramLayoutOf always unfolds them rigidly and reports a different world position from the one laid out.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: report API has no composition input
- confidence: sure

## Carrying an authored route reports it as a layout-owned route
- where: packages/diagram/src/sceneSync.ts:57 (routeOf)
- scenario: Move both ends of a connector with authored waypoints together in a scene using waypointFollower and useSceneSync. The follower translates the authored stops, then onMove emits them as EdgeRoute, whose documented storage is routed. A controlled host following that contract leaves the original waypoints in place, which take precedence when the diagram is rebuilt.
- evidence: read
- severity: medium
- fix: packages/diagram/src/diagramViewProps.ts
- size: design
- cause: route reporting discards waypoint ownership
- confidence: sure

## Double-click offers to delete an automatic loop bend that immediately reappears
- where: packages/diagram/src/waypointLayer.ts:65 (routeStateOf)
- scenario: Select a straight self-edge with default ports and no authored waypoints, then double-click its bend dot. The bend came from edgeRouter's automatic via point. The removal command treats it as an authored vertex and commits an empty waypoint list, which regenerates the same bend and can consume the double-click or report a spurious edit.
- evidence: read
- severity: low
- fix: packages/diagram/src/routeCommands.ts
- size: design
- cause: generated loop stops exposed as removable author data
- confidence: sure

## Pinning a segment misorders waypoints when a route revisits a point
- where: packages/diagram/src/waypoints.ts:168 (pinSegment)
- scenario: Route an avoid connector through a waypoint, around a loop and back to that same waypoint. Slide a segment within the loop. Both visits are assigned the index of the first occurrence, moving the later waypoint ahead of the new pins. Sliding the segment should preserve the order of the other authored stops.
- evidence: read
- severity: low
- fix:
- size: function
- cause: matching each stop from the beginning of the drawn route
- confidence: sure

## Translating cluster endpoints leaves their authored waypoints behind
- where: packages/diagram/src/waypointFollower.ts:52 (followers)
- scenario: Connect a cluster box to a node with an authored bend, then move all cluster members and the other endpoint by the same offset. The cluster's derived box follows its members, but worldWith uses its stored pose and only walks parents. The two measured deltas differ, so the bend stays where it was.
- evidence: read
- severity: medium
- fix: packages/diagram/src/worldWith.ts
- size: design
- cause: measuring stored frames for dependency-derived endpoints
- confidence: sure

## Nested stencil insertion ignores the chosen parent's layer
- where: packages/diagram/src/stencilTool.ts:109 (builtAt)
- scenario: Configure a diagram container on a separate layer from the scene's default insertion layer and draw a stencil inside it with no explicit layer override. The body and rows are assigned the fallback layer even though insertSite supplies the destination layer for a nested insert. Layer-based visibility and ordering can therefore differ from an ordinary insert into the same container.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resolving the layer independently of the insertion site
- confidence: likely

## A route drag can overwrite waypoint changes made during the gesture
- where: packages/diagram/src/waypointAction.ts:174 (createRouteEditAction)
- scenario: Start dragging a waypoint in a controlled DiagramView and replace its specs with an updated route for the same edge before release. The end handler resolves the current edge and checks eligibility but derives the final waypoints from the press-time route. Its callback can restore every other waypoint to its old position, or reintroduce a waypoint the update removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checking current eligibility without validating the captured route
- confidence: sure

## Bodies with a slot or ports row lose their divider rules
- where: packages/diagram/src/shape.ts:77 (diagramShape paint)
- scenario: Insert a stencil with a label, a divider and a slot. bodyLayoutOf records the divider in the fixed body layout, but the painter delegates to bodyRules, which immediately returns no rules without trait.body.dividers. The divider takes vertical space and is never drawn.
- evidence: read
- severity: medium
- fix: packages/diagram/src/bodyRules.ts, packages/diagram/src/bodyRelayout.ts
- size: function
- cause: rule painting recognizes only relayoutable bodies
- confidence: sure

## Sliding a short single-segment connector can leave no shifted segment
- where: packages/diagram/src/waypoints.ts:138 (dragSegment)
- scenario: Zoom in on a horizontal orthogonal connector with a gap shorter than twice JOG and drag its only segment vertically. Each endpoint stub consumes half the gap, so the two shifted endpoints coincide. The intended horizontal run shrinks to a point and the route instead has to double back at the midpoint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: independently spending half the segment on each endpoint stub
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

<!-- done: 12 findings, files read: 20 -->
