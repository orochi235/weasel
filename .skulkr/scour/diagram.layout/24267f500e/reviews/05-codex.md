## Removing an overlapping label leaves the other label displaced
- where: packages/diagram/src/labels/install.ts:159 (movingOf)
- scenario: Two labels on unrelated connectors share a preferred box and one dodges. Delete the label occupying the preferred box. The remaining label never becomes a placement candidate, so it stays displaced after the obstruction disappears.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: previous label boxes are never tracked
- confidence: sure

## Spec placement reuses obsolete obstacle boxes for fixed labels
- where: packages/diagram/src/labels/specLabels.ts:54 (keyOf)
- scenario: Reuse a spec placer with a dodge:false label whose saved placed spot changes, for example when switching between saved arrangements. Moving labels retain the cached choices even though the fixed obstacle moved. placeLabels reads the fixed label's placed spot, which the cache key omits.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: cache strips placed for fixed labels
- confidence: sure

## Flipping an endpoint label drops its longitudinal clearance
- where: packages/diagram/src/labels/place.ts:129 (candidatesOf)
- scenario: A start label has a positive inset and nonzero offset. When an obstruction makes the opposite side preferable, the same-station flip puts the center over the start station itself. It should preserve the along-route inset when only changing sides.
- evidence: read
- severity: medium
- fix: packages/diagram/src/labelTrait.ts, packages/diagram/src/labels/station.ts
- size: design
- cause: candidate and spot lose endpoint inset
- confidence: sure

## Repeated layout passes exhaust one-shot pin iterables
- where: packages/diagram/src/layout.ts:234 (untilSettled)
- scenario: Pass a generator yielding a pinned node to a layout that uses pinnedSet on each pass. If its first pass moves a neighbor, the next pass receives the exhausted generator and may move the pin. LayoutOptions accepts Iterable and promises its ids stay put throughout layout.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: iterative passes reuse an unmaterialized iterable
- confidence: sure

## Live placement reads a hop's control point as a route vertex
- where: packages/diagram/src/labels/install.ts:65 (runsOf)
- scenario: A live connector crosses another connector and draws a hop. The hop's curve command consumes multiple coordinate pairs, but runsOf advances one pair per command. Placement treats control points as vertices and can omit the final stretch, placing the label along a different route from the one its derived pose follows.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: command index used as coordinate-pair index
- confidence: sure

## A participant requested at its current position still moves with its parent
- where: packages/diagram/src/layoutAction.ts:153 (layoutPoses)
- scenario: Apply an explicit result moving a parent by 100 units and placing its child at the child's current world coordinates. The child has zero delta against the original document pose and gets skipped, so it follows the parent by 100 units instead of remaining at the requested world position.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: zero-delta shortcut ignores the already-decided parent frame
- confidence: sure

## Replacing an edge between the same nodes fails to reheat live layout
- where: packages/diagram/src/livePlan.ts:16 (shapeOf)
- scenario: In one batch replace an edge with a new id joining the same endpoints during an eased run. The graph signature stays equal, so the run does not replan and its route writes still target the removed edge. The replacement misses the layout's route.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: graph topology signature omits edge identity
- confidence: sure

## A pending planner can start its old result on a replacement scene
- where: packages/diagram/src/live.ts:209 (useLiveLayout)
- scenario: Start an asynchronous layout, then switch the hook to another scene loaded from the same specs and ids before the planner resolves. The graph comparison accepts the reply and install and run.start use the replacement scene, even though that scene never requested the run.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: pending request validates graph content without scene identity
- confidence: sure

## Planner results still apply after a participant is pinned
- where: packages/diagram/src/livePlan.ts:28 (sameGraph)
- scenario: While a planner is working, change a node's diagram trait to pinned:true without moving or resizing it. The comparison accepts the old plan and the eased producer can move the now-pinned node because its target was computed before the change.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: graph comparison omits pin state
- confidence: sure

## Resampling target waypoints cuts off bends in the last preview
- where: packages/diagram/src/liveRoutes.ts:60 (respread)
- scenario: Reroute a five-waypoint connector to three interior waypoints at (0,0), (30,0), and (30,70). The target is resampled at distances 0, 25, 50, 75, and 100, dropping the bend at distance 30. The final preview draws diagonally across the corner and the commit snaps to the actual bend.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: waypoint count matching replaces vertices with uniform samples
- confidence: sure

## Losing an endpoint during route easing can throw
- where: packages/diagram/src/liveRoutes.ts:123 (easedPaths)
- scenario: Disable reheatOnGraphChange and remove an endpoint while an existing route with waypoints is easing to a straight route, leaving the connector in the scene. Before the final frame, easedPaths sets target to an empty array for the missing dependency, then reads a missing target point for every old waypoint. The run throws before the connector's own derivePath can handle the missing dependency.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing-dependency fallback violates waypoint array length invariant
- confidence: sure

## Solid frame reads invoke the reader with two different receivers
- where: packages/diagram/src/layoutFrame.ts:55 (createSolidFrame)
- scenario: Use a SolidReader class with box3 reading a private field or an instance scale. frame.box invokes the method on the reader, but frame.box3 invokes the original function on the returned frame. Reading 3D bounds throws or produces incorrect values for the same pose.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: box3 method copied without its receiver
- confidence: sure

## Carrying a moving envelope republishes a descendant held by another gesture
- where: packages/diagram/src/layoutAction.ts:159 (layoutPoses)
- scenario: In a live layout, drag a descendant whose pose is stored outside the moving envelope's frame. The live step removes its id from the layout result, but layoutPoses adds it back with a carry pose computed from the document. The frame now publishes a pose for a node the other gesture owns.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: carry traversal ignores the supplied fixed predicate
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

<!-- done: 13 findings, files read: 19 -->
