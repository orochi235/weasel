## An edge naming a corner port is detoured around the box even though ELK already ended it on that port
- where: packages/diagram-elk/src/elkEnds.ts:46 (pickPort, with faceOf at :152)
- scenario: a node declares `{ id: 'ne', at: COMPASS.ne }` (or `sw`, `nw`) and an edge names it. ELK puts such a port on its EAST side (`ne`) or WEST side (`nw`, `sw`), so its route ends exactly on the port with a horizontal leg: end (80,0), next (90,0). `approachFace` answers `right`, but `faceOf` breaks the corner's tie by list order and answers `top`, so no port is "met" and `around` replaces the end with (80,0) → (80,-12) → (92,-12) → (92,0) → (90,0): a hook out of the top and back. The route should stay as ELK laid it, since it already ends on the port. For unnamed ends the same tie gives a wrong choice: a route entering the right face of a node with ports `ne` and `se` can only take `se`, and one with only `nw`/`ne` detours around the box. A port cast inside the bounds by an outline has the same mismatch, since ELK compares fractions of the box (600×40, u=.9, v=.5 is EAST) and `faceOf` compares absolute gaps (`top`).
- evidence: read
- severity: high
- fix: packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: a port is given one face by an order tiebreak that disagrees with ELK's side for it
- confidence: sure

## Settling a polyline route's end slides its bend through the node or past the next rank
- where: packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)
- scenario: `elkOptions: { 'elk.edgeRouting': 'POLYLINE' }`, which is supported. ELK gives an end a square leg followed by a sloped one wherever a node is shorter than its rank. For a 600-wide, 40-high node whose bottom port is at x=300, take a route (100,40), (100,50), (20,150). The bend is slid along the sloped segment's line to u=300, giving y = 50 + (50-150)*(300-100)/(100-20) = -200. The route leaves the bottom port upward, through the whole node to 200 above it, then slopes back down to (20,150) across it again. With the slope the other way ((180,150)) the bend lands at y=300, past the point it leads to, and the wire doubles back. The slide is only safe when the next segment is perpendicular to the leg; otherwise the bend should keep its distance from the box.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: unbounded extrapolation along a sloped segment
- confidence: sure

## Clusters ignore the chosen algorithm and direction whenever the algorithm is not layered
- where: packages/diagram-elk/src/toElk.ts:211 (inheritedOf)
- scenario: `elkPlan(graph, { elkOptions: { 'elk.algorithm': 'mrtree' } })` (the README's example) on a graph with a cluster holding a → b, direction `down`. The root still carries the derived `hierarchyHandling: INCLUDE_CHILDREN`, so `separate` is false and the cluster gets only spacing and node placement options. ELK honors INCLUDE_CHILDREN only for algorithms supporting compound graphs (layered). For any other it lays each compound node out on its own, and resolves one with no `algorithm` to layered, with no direction. The cluster's members are therefore laid out by layered, left to right, instead of by mrtree, down. `minimumTransposed` answers the same question correctly by also asking `layeredIn`; `inheritedOf` does not.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts
- size: line
- cause: "laid out separately" decided from hierarchyHandling alone, without the algorithm
- confidence: sure

## Root options such as edge routing and layering strategy never reach clusters in the default hierarchy mode
- where: packages/diagram-elk/src/toElk.ts:213 (inheritedOf)
- scenario: a graph with clusters and `elkOptions: { 'elk.edgeRouting': 'POLYLINE' }`, or `elk.layered.layering.strategy`, `elk.layered.cycleBreaking.strategy`, `elk.layered.crossingMinimization.*`. Under INCLUDE_CHILDREN, `inheritedOf` passes a compound node only options matching `spacing.` or `nodePlacement.`. ELK builds a nested graph from each compound node's own properties and configures its phases (cycle breaking, layering, edge routing, compaction, wrapping) from those; only `direction` is copied down. Edges inside a cluster are routed orthogonally and layered by the default strategy while the top level follows the caller's options, though the README says anything ELK takes can go in `elkOptions`.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts
- size: function
- cause: allowlist of inherited options covers only two of the per-graph families
- confidence: sure

## A cluster end's route is not the line the applied plan draws
- where: packages/diagram-elk/src/elkPlan.ts:215 (planFrom)
- scenario: edge `aG` from a node to a cluster G, whose ELK route ends at (120, G.top) with last bend (120, G.top-10), while G's top midpoint is x=200. `endAt` is undefined for a cluster, so `routes` keeps ELK's end, and `waypoints` drops it with nothing naming where it was. The cluster is a scene node with ports of its own (the four midpoints by default), so the applied edge is drawn from (120, G.top-10) slanting to the `n` port at (200, G.top). An orthogonal route comes out with a skewed last leg, and `routes` differs from the drawn line, against the README's "it is the line the applied plan draws. An orthogonal route stays orthogonal."
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/README.md
- size: design
- cause: cluster ends are never settled onto the port the diagram draws them from
- confidence: likely

## The path around a box is slanted when ELK's end sits far out in a wide margin
- where: packages/diagram-elk/src/elkEnds.ts:101 (around, `out`)
- scenario: node with `margin: { left: 60, … }` and only a west or east port, default `nodeGap` (clearance 12). ELK enters the footprint's top vertically at x = box.x - 40. No port is on the top face, so `around` ends with `out('top', end)`, which clamps x to box.x - 12. `onto` then joins that to the next bend at x = box.x - 40, giving a diagonal leg in an orthogonal route. The doc comment says the path ends "level with `end` there"; the clamp breaks that whenever the end is further beside the box than `clearance`.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: clamping the end's cross coordinate to the clearance rectangle
- confidence: sure

## Clearance around a box comes from nodeGap alone, so a detour can overshoot the next bend, hit the next rank, or run along the box
- where: packages/diagram-elk/src/elkPlan.ts:203 (planFrom)
- scenario: `{ nodeGap: 200, rankGap: 30 }` with an edge whose end needs the way around (no port on the met face): clearance is 50, so the leg taken below the node runs 20 units inside the next rank's nodes, then doubles back to ELK's bend, which is nearer the node than 50. The default has the same doubling back on a small scale: clearance 12 against ELK's default edge-to-node distance of 10. With `nodeGap: 0`, a valid gap, clearance is 0 and the wire is drawn along the node's own border. An `elk.spacing.nodeNode` given in `elkOptions` is not read here at all.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: clearance not bounded by the rank gap or by the distance to the route's next point
- confidence: sure

## A straight edge gains spurious waypoints from floating-point noise between ELK's end and the port
- where: packages/diagram-elk/src/elkEnds.ts:87 (ontoPort)
- scenario: nodes with fractional sizes (text-measured width 83.7) or positions, joined by a straight two-point edge. ELK's end is `(at.x + w/2) + d.x` while the port is `(at.x + d.x) + 0.5*w`, which can differ in the last bit. `u(next) === u(port)` is then false with no `after` to slide, so the leg "jogs": two waypoints at the middle about 1e-14 apart. The edge should have no waypoints. Applied, it is written with stored bends in the middle of a straight line, and whether it gets them depends on where the diagram sits.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts
- size: line
- cause: exact float equality between two differently summed coordinates
- confidence: likely

## An end that names no port ignores the other places a port with sites may sit
- where: packages/diagram-elk/src/elkPlan.ts:247 (drawnEnds)
- scenario: a node whose ports are `w` and `x` at the top with `sites: [bottom]` (the diagram package's decision symbols declare such a port), and an edge leaving it downward with no port named. `portPoints` lists only each port's `at`, so no port is found on the bottom face and the route is taken around the box to `w` or to the top. Naming `x` and leaving from its bottom place is a direct match, and is how the diagram would draw `x` with the route's next point below.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: line
- cause: unnamed ends offered `portsOf` rather than every port's sites
- confidence: sure

## A straight route from a port with sites can be drawn from a different site than the plan's
- where: packages/diagram-elk/src/elkPlan.ts:215 (planFrom)
- scenario: d (80×40) has port `x` at the bottom with a site on the right; its edge runs straight down to a port near the left end of a 600-wide node one rank below. The route has two points, so no waypoints are written. With none, `resolveEnd` aims the port at the other node's center, about 270 right and 136 down, and `siteToward` picks the right-hand site. The applied edge is drawn slanting from d's right side, while `routes` says a vertical line from its bottom. `sitesFacing` chose the site by the route's next point, which the diagram never sees for a two-point route.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: site chosen by the route's next point here, by the other node's center when drawn with no waypoints
- confidence: sure

## Files read
packages/diagram-elk/src/elkEnds.ts
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 10 findings, files read: 6 -->
