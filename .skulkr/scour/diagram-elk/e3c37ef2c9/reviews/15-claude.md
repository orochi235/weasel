## A port at a corner (or one ELK calls east/west but `faceOf` calls top/bottom) gets a detour looped onto a route that already ends on it
- where: packages/diagram-elk/src/elkEnds.ts:46 (pickPort), with faceOf at :152
- scenario: an edge names a port at `COMPASS.ne` (`{u:1,v:0}`) on an 80×40 node, no margin. ELK's `calcPortSide` reads that point as EAST (`wx+wy>=1 && wx-wy>=0`), so its route leaves the port horizontally to the right. `approachFace` says `right`; `faceOf` breaks the corner's tie to `top`, so `met` is empty and `around()` runs: the route becomes port → 12 up → (right+12, top-12) → (right+12, top) → the rest. It should stay ELK's own route, which already started exactly on the port. `nw` (ELK west, faceOf top) and `sw` (ELK west, faceOf bottom) do the same, and so does a diamond's `ne` port, cast to (60,10): ELK east, faceOf top.
- evidence: read
- severity: medium
- size: function
- cause: port's face decided by absolute nearest edge with a fixed tie order, not by the side the route really uses, and no check that the end is already on the port
- confidence: sure

## An L-shaped route's bend slides past the far end, so the line enters the target through its body
- where: packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)
- scenario: `direction: 'down'`, a wide source (600×40 at x 0, default ports) and a target whose edge names its west port at (250, 200), box x 250..330. ELK's route is `(100,40) → (100,200) → (250,200)`. The source end moves to port `s` at x=300, and the bend slides along the horizontal leg to (300,200), past the route's last point at x=250. The result, `(300,40) → (300,200) → (250,200)`, comes down through the target's top and reaches its west port from inside the box. When `after` is the route's other end, the slide has to stop short of it or the leg has to jog instead.
- evidence: read
- severity: medium
- size: function
- cause: slide of the bend is not bounded when the point after it is the other end
- confidence: likely

## Sliding the whole first leg onto the port drags a long vertical run through nodes of the ranks it crosses
- where: packages/diagram-elk/src/elkEnds.ts:89 (ontoPort)
- scenario: a wide node `a` (600×40, default ports) with edges to `b` in the next rank and to `d` two ranks down. ELK leaves `a` at x=500 and runs straight down past `b`, which stands under a's middle, before its first bend or straight to `d`. The only south port is at x=300, so the entire leg is moved to x=300 (or, on a two-point route, everything down to its midpoint `mid`, which is level with the middle rank), and the wire is drawn through `b`. The offset onto the port should be taken up in the gap next to the node, leaving ELK's cleared long run where it was. The label point follows the moved leg too, away from the room ELK kept for it.
- evidence: read
- severity: medium
- size: function
- cause: the port offset is absorbed at the first bend or the midpoint, however many ranks away, instead of beside the node
- confidence: likely

## A detour around a box joins ELK's route diagonally, or with a backtracking spur
- where: packages/diagram-elk/src/elkEnds.ts:59 (pickPort) and :101 (around, `out`)
- scenario: node `b` has only `w`/`e` ports and `margin.right` 40, default `nodeGap` (clearance 12), and an unnamed edge end arrives from above at the footprint's top, 30 right of the box. `out('top', end)` clamps x to box.right+12, while the next point kept from the route (`r.slice(1)`) is still at box.right+30, so the join is a slanted leg in an orthogonal route. README: "An orthogonal route stays orthogonal". Separately, with `rankGap: 20` and the default nodeGap, ELK's last bend is about 10 above the box, but the detour goes out to 12, past that bend, and doubles back to it.
- evidence: read
- severity: medium
- size: function
- cause: the detour's last point is clamped to the clearance box and ignores where the next route point is
- confidence: sure

## Naming one port on a node puts every other edge end on that node at its corner
- where: packages/diagram-elk/src/toElk.ts:204 (leafOf)
- scenario: `a` has two edges, `a→b` naming port `e` and `a→c` naming none. The named port makes the whole leaf `elk.portConstraints: FIXED_POS`. The unnamed end joins the node itself, and elkjs's `createPort` gives it a new port at position (0,0) with only its side set; `placeHorizontalFixedPosPorts`/`placeVerticalFixedPosPorts` then set only the coordinate across the border. So under `direction: 'down'` every unnamed end leaves from the node's left corner (x=0), all on one point, instead of being centered or spread along the bottom. `c` is lined up with a's left edge rather than its middle, and the route gets a half-width jog when it is moved to port `s`. Adding a named port to one edge shifts the layout of the others.
- evidence: read
- severity: medium
- size: function
- cause: FIXED_POS is per node, and free ends on such a node are given no port or position of their own
- confidence: likely

## A port's side is left for ELK to guess, which is wrong for ports inside a node's footprint
- where: packages/diagram-elk/src/toElk.ts:202 (leafOf)
- scenario: an 80×40 body with a left port-label margin of 40 and a named west row port near its top (v=0.1). In the 120×40 footprint the port sits at (40,4), and elkjs's `calcPortSide` computes 0.33+0.1 < 1 and 0.33−0.1 > 0, so it is NORTH. With a left margin of 100 and the port at v=0.5 it comes out EAST, the opposite side, and ELK routes from the port rightward through the node. The adapter knows the port's `normal` but passes no `elk.port.side`, so ELK ranks and routes the edge from the wrong side and `settledRoute` then adds a detour around the box.
- evidence: read
- severity: medium
- size: function
- cause: `elk.port.side` not set from the port's normal
- confidence: sure

## With an algorithm other than layered, what a cluster holds is laid out by layered, to the right
- where: packages/diagram-elk/src/toElk.ts:210 (inheritedOf)
- scenario: the README's `elkPlan(graph, { elkOptions: { 'elk.algorithm': 'mrtree' } })` on a graph with a cluster, `direction: 'down'`. `hierarchyHandling` is still `INCLUDE_CHILDREN`, so the compound node gets only spacing and node placement options. mrtree does not lay out compound graphs at once, so ELK's `$layoutRecursively` lays each cluster out separately, and `$resolveAlgorithm` falls back to `org.eclipse.elk.layered` where a compound node names no algorithm; with no direction either, layered runs RIGHT. The cluster's members come out as a left-to-right layered graph inside a downward tree. The algorithm and direction should be passed down whenever ELK will lay the levels out separately, not only when the option says so.
- evidence: read
- severity: medium
- size: function
- cause: "laid out separately" is read off `hierarchyHandling` alone, ignoring that the algorithm may not support it
- confidence: likely

## A straight edge is given a needless collinear waypoint
- where: packages/diagram-elk/src/elkEnds.ts:92 (ontoPort), via elkPlan.ts:215 (planFrom)
- scenario: ELK routes `a→b` as one straight vertical at x=26, because a second edge shares both nodes, and both ports are at x=40. The `from` pass jogs to `[(40,y0),(40,mid),(26,mid),(26,y1)]`; the `to` pass slides the bend onto x=40 and gives `[(40,y0),(40,mid),(40,mid),(40,y1)]`. `dedupe` drops only the repeated point, so the plan writes a waypoint at (40,mid) on a line that is straight. `LayoutPlan.waypoints` says a straight edge is absent from it, and the applied edge now stores a waypoint. A last-bit difference between the port's and the route's x does the same to an otherwise untouched straight edge.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkEnds.ts
- size: line
- cause: interior points collinear with their neighbors are never removed
- confidence: sure

## A straight route to a port with `sites` can be drawn to a different place than `routes` says
- where: packages/diagram-elk/src/elkPlan.ts:215 (planFrom)
- scenario: a 600-wide source's named port at u=0.05 on its bottom runs straight down to a port on the target with places left, top and right. `sitesFacing` picks the top, facing the route's next point, and the two-point route is left out of `waypoints`. With no waypoints, the diagram's `endAims` aims the target end at the source's center, 270 to the right and about 116 up, so `siteToward` picks the right-hand place. The drawn edge ends there, while `plan.routes` says it ends at the top: "it is the line the applied plan draws" does not hold.
- evidence: read
- severity: low
- size: function
- cause: site chosen from the route's next point, but drawn by the other node's center when no waypoint is written
- confidence: likely

## Files read
packages/diagram-elk/src/elkEnds.ts
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 9 findings, files read: 6 -->
