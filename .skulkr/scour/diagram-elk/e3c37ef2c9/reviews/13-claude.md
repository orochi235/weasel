## An edge at a corner port, or a port on a sloped outline, is drawn with a detour around its own node
- where: packages/diagram-elk/src/elkEnds.ts:138 (faceOf, used by pickPort at :46)
- scenario: an edge names a port at a corner (`COMPASS.nw`, `ne` or `sw`), say `ne` on an 80×40 node. ELK gets the port FIXED_POS at (80,0) and puts it on the EAST side, so its route already starts at the port and leaves horizontally. `approachFace` answers `right`, but `faceOf` ties top/right at gap 0 and keeps the first, `top`. `met` is empty, so the end is rebuilt with `around`: (80,0) → (80,-12) → (92,-12) → (92,0) → the rest of the route, a hook drawn at a port the route had already met. The same happens without corners: a triangle outline's `e` port in a 120×40 box sits at (90,20), 30 from the right and 20 from the top, so `faceOf` says `top` while ELK says EAST. It should end on the port, unchanged.
- evidence: read (ELK's rule is `calcPortSide_0` in node_modules/elkjs/lib/elk-worker.js:73024, which splits the box by its diagonals in relative coordinates; `faceOf` uses absolute distance, first face on a tie)
- severity: high
- fix: packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/src/elkPlan.drawn.test.ts
- size: function
- cause: port's face decided by a different rule from ELK's, and a corner port given only one face
- confidence: sure

## Moving a long edge's leg onto the port carries it through a node in a rank it crosses
- where: packages/diagram-elk/src/elkEnds.ts:84 (ontoPort)
- scenario: `a→b, b→c, a→c` with default ports. ELK gives `a` two free places on its bottom face (about x 26.7 and 53.3 of 80) and runs `a→c` straight down at 53.3, past `b`, which it need keep only `spacing.edgeNode` (10) away, so `b` may reach x 43.3. `ontoPort` moves the whole leg to the `s` port at x 40, and the wire runs through `b`. A wide node is worse: a 600-wide `a` has its port hundreds of units from where ELK left it. With no bend to slide, the jog goes at the midpoint of the entire leg, which for an edge crossing one rank is the middle of that rank. The shift should happen in the gap between the end's own rank and the next, leaving the rest of ELK's line where ELK cleared it. The label's room is left behind as well, since `labels` is then the nearest point on the moved line.
- evidence: read
- severity: high
- fix: packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: the whole end leg is translated, with no regard for the ranks it crosses
- confidence: likely

## A cluster's members are laid out by layered, left to right, when `elkOptions` names another algorithm
- where: packages/diagram-elk/src/toElk.ts:204 (inheritedOf)
- scenario: the README's own `elkPlan(graph, { elkOptions: { 'elk.algorithm': 'mrtree' } })` on a graph with a cluster holding `x→y`. `hierarchyHandling` is still the derived `INCLUDE_CHILDREN`, so `separate` is false and the cluster gets only spacing and node placement. mrtree cannot lay out levels at once, so ELK recurses and lays the cluster out on its own. With no algorithm or direction it takes layered and RIGHT: `y` lands to the right of `x` in a diagram laid `down`, and not by mrtree. An ordered cluster loses its model order the same way. `minimumTransposed` in the same file already knows levels are laid out at once only under layered (`layeredIn(options) && INCLUDE_CHILDREN`); `inheritedOf` answers the same question without the algorithm.
- evidence: read (elk-worker.js:68691 recurses unless the algorithm supports compound graphs)
- severity: high
- fix: packages/diagram-elk/src/toElk.ts, packages/diagram-elk/src/toElk.options.test.ts
- size: line
- cause: "laid out separately" decided from hierarchyHandling alone
- confidence: sure

## A reordering cluster's member order is not enforced under the default options
- where: packages/diagram-elk/src/toElk.ts:153 (toElk, `rootOptions` and `inherited`)
- scenario: default `INCLUDE_CHILDREN`; cluster G holds `a, b, c, d`, `ordered: ['a','b','c','d']`, with edges `a→d` and `b→c`. Keeping the order means the two wires cross. The model-order options go on the root only, but ELK gives a node a model order only when its direct parent carries such an option, and reads `forceNodeModelOrder` from the graph the layer belongs to. G carries neither and every top-level child is marked `noModelOrder`, so no node has a model order at all and crossing minimization is free to put `d` before `c`. The README and the comment at :150 both say the order is forced. The existing default-mode test passes because its edges put no pressure on the order; only the `SEPARATE_CHILDREN` test does.
- evidence: read (elk-worker.js:34154-34156 `$needsModelOrderBasedOnParent($getParent_2(elknode))`, :52854; :34034 says ELK does not support model order in nested graphs under INCLUDE_CHILDREN)
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts, packages/diagram-elk/src/toElk.options.test.ts, packages/diagram-elk/README.md
- size: design
- cause: root model-order options assumed to reach nested graphs
- confidence: likely

## `elkOptions` other than spacing and node placement do not reach the inside of clusters
- where: packages/diagram-elk/src/toElk.ts:204 (inheritedOf, `held`)
- scenario: `elkOptions: { 'elk.edgeRouting': 'POLYLINE' }`, or `'elk.layered.layering.strategy'`, or `'elk.layered.cycleBreaking.strategy'`, on a graph with a cluster under the default `INCLUDE_CHILDREN`. ELK reads each of these from every nested graph's own properties, and `held` passes only keys containing `spacing.` or `nodePlacement.`. Edges between a cluster's members stay orthogonal while the rest are polylines, and its members are layered by the default strategy. The caller's option should apply throughout.
- evidence: read (elk-worker.js:34167 creates each nested graph from its own node's properties; :28461-28465 picks each phase per graph)
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts, packages/diagram-elk/src/toElk.options.test.ts
- size: function
- cause: incomplete list of per-graph options passed down
- confidence: sure

## A route taken around a box overshoots ELK's bend and doubles back, or runs into the next rank
- where: packages/diagram-elk/src/elkEnds.ts:62 (pickPort, `[...path, ...r.slice(1)]`), clearance from packages/diagram-elk/src/elkPlan.ts:221
- scenario: a node with only `e` and `w` ports (a table's rows), an unnamed end, ranks down, and an edge that bends. With default gaps the clearance is 48 / 4 = 12, while ELK can put the first bend 10 below the node. The path comes out at y = bottom + 12 and then goes back up to the bend at bottom + 10, a spur in the wire. Since the clearance scales with `nodeGap` and is never held to `rankGap` or to the bend, `nodeGap: 200, rankGap: 40` gives 50, and the detour runs through the neighboring rank's nodes.
- evidence: read (ELK's first slot is `xpos + edgeNodeSpacing`, elk-worker.js:58238, 10 by default)
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: clearance derived from nodeGap and not limited by the leg it joins
- confidence: likely

## A straight edge comes back with needless waypoints, from collinear points and from float-sized jogs
- where: packages/diagram-elk/src/elkEnds.ts:92 (ontoPort), :33 (settledRoute's `dedupe`)
- scenario: ELK runs an edge straight at x 53 between two aligned nodes whose ports are at x 40. Settling the first end jogs at the middle; settling the second slides the bend back; the route is (40,0), (40,mid), (40,end), and `dedupe` drops only identical points. `waypoints` gets a bend in the middle of a straight line, which `applyLayout` stores on the edge, so the edge kinks at that point as soon as either node is moved. The same happens where ELK did meet the port: `u(next) === u(port)` compares ELK's shifted x with a port computed from the node's shifted corner plus half its width, which can differ in the last bit at fractional positions, and with a raised `tolerance` a node left in place makes it a visible sub-unit jog.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkEnds.ts
- size: function
- cause: exact float equality, and no removal of collinear points
- confidence: sure

## An orthogonal edge to a cluster is drawn with a slanted last leg, and `routes` is not the line drawn
- where: packages/diagram-elk/src/elkPlan.ts:266 (drawnEnds, no end for a cluster), packages/diagram-elk/src/elkEnds.ts:28 (settledRoute)
- scenario: `a→G`, G a cluster, where ELK's route bends and meets G's top at x 30 of a 200-wide box. The plan keeps the bend at x 30 as a waypoint and names no port at G. The diagram resolves a cluster end like any other, to one of the four midpoints of the box it derives from the members, so with the default `straight` router the last leg slants from (30, bend) to (100, top). The README says each route ends "on those ports where the node will stand, so it is the line the applied plan draws. An orthogonal route stays orthogonal", which is false for every cluster end not already at a midpoint. The cluster's derived box and default ports are enough to settle this end like a node's.
- evidence: read (`edgeRouter` and `resolveEnd` in packages/diagram/src/edge.ts)
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/elkEnds.ts, packages/diagram-elk/README.md
- size: function
- cause: cluster ends left unsettled though the diagram draws them from ports
- confidence: likely

## An unnamed end goes around its node to a port that has a site on the face it met
- where: packages/diagram-elk/src/elkPlan.ts:275 (drawnEnds, `portPoints` for an unnamed end)
- scenario: a node whose one port is `x` at the top with `sites: [{ u: 0.5, v: 1 }]`, and an edge leaving it downward without naming a port. `portPoints` lists only each port's `at`, so the bottom face looks portless and the route is taken from the top around the side of the box. The plan then names `x`, which has a place at the bottom, where the same edge naming `x` itself would leave directly.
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

<!-- done: 9 findings, files read: 6 -->
