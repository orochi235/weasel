## A route ELK already ended exactly on a named corner port is given a notch around the corner
- where: packages/diagram-elk/src/elkEnds.ts:50 (pickPort), with faceOf at :150
- scenario: an edge names `ne` (`COMPASS.ne`, u 1, v 0) on an 80×40 node. No `elk.port.side` is sent, so ELK infers the side from the position and takes a top-right corner as EAST; the route starts at (80,0) and runs right. `approachFace` answers `right`, but `faceOf` breaks the corner's tie to `top`, so `met` is empty and `around` runs: (80,0) → (80,-12) → (92,-12) → (92,0) → on. The end was already on the port, so the route should be ELK's own. `nw` and `sw` do the same (ELK takes both as WEST, `faceOf` says top and bottom), and so do compass-corner ports cast onto a wide ellipse, where the nearest face by distance is not ELK's.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/src/toElk.ts
- size: function
- cause: a port is held to one face by a tie-break, even when the route already ends on it
- confidence: likely

## A side port on a node with a margin is handed to ELK without its side, and ELK takes it for a top or bottom port
- where: packages/diagram-elk/src/toElk.ts:203 (leafOf)
- scenario: a body 120×160 with 40 of margin left and right (what a built body's outside port labels give it) has a west row port 20 below its top. In the 200×160 footprint the port is at (40,20), inside the node. `leafOf` sends only x/y under `FIXED_POS`; ELK infers the side from the relative position (0.2, 0.125), which falls in its NORTH region. The edge is routed out of the top, and `settledRoute` then wraps it around the box's corner back to the west port. It should be laid out as leaving by the west; the port's face or normal is known here and `elk.port.side` is never set.
- evidence: read
- severity: medium
- size: function
- cause: port side left for ELK to infer from a position inside the footprint
- confidence: likely

## Under POLYLINE routing, moving an end onto its port can throw the first bend hundreds of units past the node
- where: packages/diagram-elk/src/elkEnds.ts:92 (ontoPort)
- scenario: `elk.edgeRouting: POLYLINE`, which is allowed, gives a route whose first leg is square and whose second is a steep slant: (20,40), (20,60), (15,156). The port is at (40,40). The bend slides along the slanted leg's line to v = 60 + (60−156)·(40−20)/(20−15) = −324, so the route runs from the bottom port up through the node to (40,−324) and back down. The nearer to parallel the two legs are, the further it goes. A slide should apply only where the next leg is square to this one, or be bounded, with the jog used otherwise.
- evidence: read
- severity: medium
- size: function
- cause: unbounded line intersection for near-parallel legs
- confidence: sure

## A route taken around a box doubles back when ELK's first bend is nearer the box than the clearance
- where: packages/diagram-elk/src/elkEnds.ts:62 (pickPort), with around at :100; clearance set at packages/diagram-elk/src/elkPlan.ts:204
- scenario: ranks run down with default options, and a source node has only east and west ports, with an edge naming none. ELK leaves by the bottom and first bends 10 below it (its default edge–node spacing between layers). `clearance` is nodeGap/4 = 12, so the path is east port → … → (x, bottom+12), then `r.slice(1)` continues at (x, bottom+10): the wire turns back on itself for 2 units before it goes sideways. With `nodeGap: 120` the clearance is 30 and the spur is 20. The walk should join the route where it meets it, or keep its offset within the first leg's length.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: clearance not checked against the leg it joins
- confidence: likely

## A straight edge gains two waypoints when its port differs from ELK's end by float rounding
- where: packages/diagram-elk/src/elkEnds.ts:91 (ontoPort)
- scenario: two nodes in line, joined by a straight two-point route, in a diagram standing at fractional coordinates. The route's x is `elkEnd + shift`, while the port's is `(elkNode + shift) + width/2`; the two sums can differ in the last bit, as (0.1+0.2)+0.3 and 0.1+(0.2+0.3) do. `u(next) === u(port)` is then false, there is no `after`, and the leg jogs by about 1e-14 at its middle. The plan reports two interior `waypoints` for a straight edge, `applyLayout` stores them, and a later drag of either node bends the wire through that stale midpoint. The same diagram at whole coordinates has no waypoints. The comparison needs a tolerance.
- evidence: read
- severity: medium
- size: line
- cause: exact float comparison of positions computed two ways
- confidence: likely

## A port at a node's center, or one with no direction, is treated as being on the top face, so wires detour around the node
- where: packages/diagram-elk/src/elkEnds.ts:52 (pickPort), with faceOf at :150
- scenario: a node 80×40 declares the one port `{ id: 'c', at: { u: 0.5, v: 0.5 } }`, whose normal is `null`: "no preferred direction — a router goes straight at it". An edge leaving downward meets the bottom face. `faceOf` puts the center on `top` (a tie at 20 between top and bottom), so nothing is met and the route is drawn from the center up through the top, around a side and back under the node. It should run straight from the center to ELK's next point. A port given `normal: null` elsewhere on the node is held to a face the same way, since `Port.normal` is never read.
- evidence: read
- severity: medium
- size: function
- cause: Port.normal ignored; every port forced onto a face
- confidence: sure

## An end that names no port ignores ports' `sites`, so a wire goes around the box to a port that has a place on the face it met
- where: packages/diagram-elk/src/elkPlan.ts:253 (drawnEnds)
- scenario: a decision node has ports `in` (left) and `x` (`at` top, `sites` bottom), and an edge from it names no port. ELK leaves by the bottom. `drawnEnds` offers `portPoints`, each port at `at` only, so no port is found on the bottom face and the route walks around the box to `in` or to `x` at the top. The diagram would draw `x` at its bottom place for a wire going down, and an edge that names `x` gets exactly that through `portSites`. The two paths answer where port `x` may sit differently.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/toElk.ts
- size: line
- cause: sites considered only for named ports
- confidence: sure

## Files read
packages/diagram-elk/src/elkEnds.ts
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 7 findings, files read: 6 -->
