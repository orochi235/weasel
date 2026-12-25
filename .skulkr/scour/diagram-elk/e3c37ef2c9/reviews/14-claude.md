## A reordering cluster's `ordered` member order is not enforced under the default hierarchy handling
- where: packages/diagram-elk/src/toElk.ts:166 (toElk, `rootOptions` / `inherited`; `MODEL_ORDER`)
- scenario: cluster G with `ordered: ['p1','p2','q1','q2']` and edges p1→q2, p2→q1, laid out with default options (`INCLUDE_CHILDREN`). Keeping the order costs one crossing, and ELK is free to swap a rank to remove it, so p or q members come out reversed. The README and `GraphCluster.ordered` say the order is kept across every rank.
- evidence: read. elkjs `$importHierarchicalGraph` (elk-worker.js:34155) gives a node a model order only when its own parent's options ask for one, and `GraphInfoHolder` / `minimizeCrossings_0` (53205, 52854) read `forceNodeModelOrder` off each nested graph. The options sit on the root only, whose direct children are all marked `noModelOrder`, so no cluster member gets a model order. Setting them on the compound node throws (34183), so the root options cannot do this. The one default-mode test (toElk.options.test.ts:56) has no crossing pulling against the order; the test that does runs only under `SEPARATE_CHILDREN`.
- severity: high
- fix: packages/diagram-elk/src/toElk.ts, packages/diagram-elk/src/toElk.options.test.ts
- size: design
- cause: model-order options on the root do not reach nested graphs
- confidence: sure

## Moving a route end to its port shifts a long leg sideways through nodes the route was clear of
- where: packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)
- scenario: a→b, b→c, a→c, all 240 wide, direction down. ELK spreads a's two free ends along its bottom (x≈80 and 160), and can run a→c straight down beside b, whose right edge is at about x=150. Both ends then move to the center ports at x=120: the first end jogs at the leg's midpoint, which is level with b, and the second slides that bend onto x=120, leaving a straight line from a to c through b. A leg with a bend does the same: `slid` moves the whole leg, however many ranks it crosses, and for an L into a side port it moves the bend to the port's x, which can be past the target's near side, so the wire runs through the target.
- evidence: read. `slid` moves the entire end leg from `u(next)` to `u(port)`, and the no-bend case jogs at `(v(end)+v(next))/2`; neither keeps the shift within the gap next to the node.
- severity: high
- size: function
- cause: end shift applied to the whole leg, or at its midpoint, not beside the node
- confidence: likely

## Named ports on a node with a margin get the wrong side in ELK, because the port's side is never passed
- where: packages/diagram-elk/src/toElk.ts:235 (leafOf)
- scenario: node 80×40 with `margin.bottom: 60` (a label under a figure) and an edge naming its `s` port. The port goes in at (40, 40) of an 80×100 footprint with `FIXED_POS` and no `elk.port.side`. ELK infers NORTH, so the edge leaves upward; `settledRoute` then sees a `top` approach to a bottom port and wraps the wire around the box. Likewise `e` on a 36×36 figure with 60 of margin either side and 20 below is inferred NORTH. A spec's `normal`, documented as the direction an edge leaves along, is dropped the same way.
- evidence: read. elkjs `calcPortSide` (elk-worker.js:32488) picks the side from the port's fractional place in the node: here 0.5 + 0.4 < 1, 0.5 − 0.4 > 0 and 0.4 < 0.5 give NORTH. `portSites` returns the `normal` that would settle it, and `leafOf` reads only `point`.
- severity: high
- size: function
- cause: port side/normal not handed to ELK
- confidence: sure

## An edge naming a corner port is drawn with a needless loop around that corner
- where: packages/diagram-elk/src/elkEnds.ts:151 (faceOf, as used by pickPort)
- scenario: an 80×40 node with a port at `COMPASS.sw` and an edge naming it. ELK treats the corner as WEST, so the route ends horizontally at (0, 40) and `approachFace` says `left`. `faceOf` calls the same port `bottom`, so no port counts as met and `around` produces (0,40) → (0,52) → (−12,52) → (−12,40) → rest of the route, a square notch at the corner. It should end at the port ELK already routed to. `nw` and `ne` do the same (ELK: WEST and EAST; `faceOf`: `top`); only `se` agrees. Unnamed ends lose corner ports too: with only `nw` and `sw` ports, a route meeting the left face finds none there.
- evidence: read. `faceOf` breaks a tie by `FACES` order, while elkjs `calcPortSide` (elk-worker.js:32523) gives a corner to WEST or EAST. The same mismatch reaches ports cast inside the box by an outline, where ELK compares fractions of the size and `faceOf` compares distances.
- severity: medium
- size: function
- cause: a corner port belongs to one face, picked by a different rule than ELK's
- confidence: sure

## With a non-layered `elk.algorithm`, each cluster's inside is laid out by layered, rightward, ignoring the algorithm and direction
- where: packages/diagram-elk/src/toElk.ts:246 (inheritedOf)
- scenario: `elkPlan(graph, { direction: 'down', elkOptions: { 'elk.algorithm': 'mrtree' } })` (the README's own option) on a graph with a cluster holding a→b. The members come out side by side, laid out left to right by layered, while the rest is a downward tree.
- evidence: read. `elkRootOptions` always sets `INCLUDE_CHILDREN`, so `separate` is false and only spacing and node placement are copied. elkjs honors `INCLUDE_CHILDREN` only for an algorithm that supports compound graphs or clusters (elk-worker.js:68691) and otherwise lays each child out alone, resolving a missing algorithm to layered (69306) with an undefined direction. `minimumTransposed` already checks `layeredIn`; `inheritedOf` does not.
- severity: medium
- size: line
- cause: `separate` ignores whether the algorithm lays the hierarchy out at once
- confidence: likely

## `elk.edgeRouting` and the layering options in `elkOptions` do not reach edges and nodes inside clusters
- where: packages/diagram-elk/src/toElk.ts:249 (inheritedOf, `held`)
- scenario: `elkOptions: { 'elk.edgeRouting': 'POLYLINE' }` on a graph with a cluster holding a branching subgraph. Edges between top-level nodes are polylines and edges between the cluster's members stay orthogonal. `elk.layered.layering.strategy` and `elk.layered.cycleBreaking.strategy` likewise apply only outside clusters.
- evidence: read. elkjs `$prepareGraphForLayout` (elk-worker.js:28461-28465) picks cycle breaking, layering and edge routing from each nested graph's own properties, and `$importHierarchicalGraph` copies down only the direction. `held` matches only `spacing.` and `nodePlacement.`, though its doc says it hands on what ELK reads from each compound node.
- severity: medium
- size: line
- cause: incomplete list of options ELK reads per nested graph
- confidence: sure

## An edge to or from a cluster is not drawn along `ElkPlan.routes`, and its last leg goes diagonal
- where: packages/diagram-elk/src/elkPlan.ts:228 (planFrom) and :268 (drawnEnds)
- scenario: a → cluster G, where ELK meets G's top away from its middle. The plan names no port for that end and `waypoints` drops the end point, so the diagram ends the edge on whichever of G's four midpoint ports faces the last waypoint. The last leg slants from the last bend to G's top middle, or, for a route with no bends, the whole edge slants. The `routes` doc and README say it is the line the applied plan draws and that an orthogonal route stays orthogonal.
- evidence: read. `drawnEnds` returns undefined for a cluster, so `settledRoute` leaves that end alone. `resolveEnd` in packages/diagram/src/edge.ts:50 then falls to `facing(allPorts(dep), toward)`, and a cluster with no declared ports has the four compass midpoints.
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: cluster ends never settled onto a port
- confidence: likely

## Under POLYLINE routing, sliding a bend along a slanted segment can put it inside the node
- where: packages/diagram-elk/src/elkEnds.ts:100 (ontoPort)
- scenario: `elk.edgeRouting: POLYLINE`, a wide node with its bottom at y=40, and a route (0,40) → (0,50) → (100,60) whose port is at x=−300. The bend slides along the slanted segment's line to (−300, 20), above the node's bottom, so the edge leaves the port going up into the node and then crosses out through it.
- evidence: read. `v(next) + (v(next) − v(after))·(u(port) − u(next))/(u(next) − u(after))` = 50 + (−10·−300)/(−100) = 20. Nothing keeps the bend on the outer side of the port.
- severity: medium
- size: function
- cause: unbounded extrapolation along the next segment
- confidence: sure

## A route taken around a node with a margin can get a diagonal segment in an orthogonal layout
- where: packages/diagram-elk/src/elkEnds.ts:118 (around, `out` / `clamp`)
- scenario: node b, 80×40 with `margin.left: 40` and only a bottom port, default `nodeGap` (clearance 12). ELK's free end comes straight down onto the footprint's top at 10 from its left, 30 left of the box. No port is on the top face, so `around` ends at `out('top', end)`, whose x is clamped to 12 left of the box. The next point is still ELK's own at 30 left, so the joining segment is diagonal.
- evidence: read. `clamp(p.x, o.l, o.r)` changes the end's x whenever it meets the footprint more than `clearance` outside the box, and `pickPort`'s `onto` appends `r.slice(1)` unchanged. The comment promises a path "ending level with `end`".
- severity: medium
- size: function
- cause: end clamped to box plus clearance though it can lie anywhere in the margin
- confidence: sure

## A straight edge can gain two spurious waypoints from floating-point noise
- where: packages/diagram-elk/src/elkEnds.ts:98 (ontoPort)
- scenario: two aligned nodes of a measured, fractional width (83.3, say) at a fractional position, joined by one straight vertical edge. The port's x is `(at.x + d.x) + 0.5·width` and the route's is `(at.x + 0.5·width) + d.x`, which can differ in the last bit. `u(next) === u(port)` is then false with no bend to slide, so the edge gets a jog of about 1e-13 at its middle: two coincident waypoints on an edge that should have none. Whether it happens depends on where the diagram stands, so an edge can gain and lose waypoints between layouts.
- evidence: read. The comparison is exact, unlike `approachFace`'s 1e-6 tie, and `dedupe` is exact too, so the pair survives into `waypoints`.
- severity: low
- size: line
- cause: exact float comparison between two differently rounded sums
- confidence: likely

## Files read

packages/diagram-elk/src/elkEnds.ts
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 10 findings, files read: 6 -->
