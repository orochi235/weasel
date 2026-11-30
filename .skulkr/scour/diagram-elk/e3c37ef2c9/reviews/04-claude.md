# diagram-elk findings

## An authored edge is still handed to ELK, which keeps room for it in every rank it crosses, unlike the diagram's own `layered`
- where: packages/diagram-elk/src/toElk.ts:120 (toElk, `elkEdges`)
- scenario: a graph with an `authored: true` edge from a rank-0 node to a rank-3 node. `toElk` sends it to ELK as an ordinary edge, minus its label, so ELK layered adds long-edge dummy nodes in ranks 1 and 2 and spaces their real nodes around them. `planFrom` then throws away ELK's route for it (`edge.authored` skip), so the room is held for a route nobody draws. `GraphEdge.authored` says layout "keeps no room for it in the ranks it crosses", and `layered/expand.ts:182` drops such an edge's chain. So the same decision gets two answers. It should either leave the edge out of ELK's graph (or keep it only where it doesn't cross a rank), or say why ELK needs it for ranking.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts
- size: function
- cause: only the label is dropped for authored edges
- confidence: likely

## Port choice for a node with a margin compares faces against the footprint while the route end sits on the real box
- where: packages/diagram-elk/src/elkPlan.ts:227 (endPorts, `nearest`)
- scenario: `graph` here is the footprint graph, so `box` is the footprint (real box grown by `margin`), while `route` has already been pulled onto the real box by `pulledOnto`. Take an 80×40 node with `margin.top = 30` (a label above it) and default ports, and an edge ELK brings in from above at x = 10. The pulled end is (10, 30) in the footprint frame: 30 from the footprint's top, 10 from its left. `faceOf` answers `left`, so the W port is chosen instead of N, and the wire runs across the box to the side port. Faces should be measured against the real box (`boxOf`), or against the unpulled ELK end.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: footprint box mixed with real-box point
- confidence: likely

## `pulledOnto` can leave a route end off the node: in the margin strip beside it, or at the footprint after a diagonal last leg
- where: packages/diagram-elk/src/elkPlan.ts:248 (pulledOnto)
- scenario: (a) A node with side margins (say `margin.left = 40` for a side label) and several incoming edges. ELK spreads free endpoints across the footprint's whole top face, so one lands at an x inside the left 40-unit strip. Its last leg is vertical, so only y gets clamped; x stays outside `box.x..box.x+width`, and the route ends in empty space beside the node. (b) With `elkOptions: { 'elk.edgeRouting': 'POLYLINE' }` (or SPLINES), the last leg is diagonal, so `end` comes back unchanged and the route stops at the footprint, a margin's distance from the box. In both cases the end should land on the box: clamp the other coordinate too, or intersect the leg with the box.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: clamps only one axis, and only for axis-aligned legs
- confidence: likely

## Spline routing passed through `elkOptions` comes back as a polyline through Bézier control points
- where: packages/diagram-elk/src/fromElk.ts:46 (fromElk, route assembly)
- scenario: `elkOptions: { 'elk.edgeRouting': 'SPLINES' }`. ELK's sections then carry the spline's control points in `bendPoints`, but `fromElk` reads them as route corners, and `planFrom` hands them out as `waypoints` and `routes`. The wire is drawn as straight segments through points off the curve, and `nearestOnRoute` puts labels on that wrong polyline. Either reject or override `edgeRouting` the way the `json.*` coordinate options are pinned, or read spline sections as curves.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram-elk/src/fromElk.ts
- size: function
- cause: bendPoints read as corners regardless of routing
- confidence: likely

## A short-form spacing or placement option from `elkOptions` is not carried into clusters
- where: packages/diagram-elk/src/toElk.ts:174 (spacingOf), packages/diagram-elk/src/elkPlan.ts:89 (shortIds)
- scenario: `shortIds` rewrites a suffix id to its full `elk.` form only when it names one of the derived options. So `elkOptions: { 'spacing.edgeNode': '40' }` reaches the root still as `spacing.edgeNode`. ELK accepts it there, but `spacingOf`'s regex needs an `elk.` prefix, so clusters never inherit it. Edges inside every cluster keep ELK's default spacing while the same option written as `elk.spacing.edgeNode` applies everywhere. The same goes for `layered.spacing.*` and `nodePlacement.*` keys not in the derived set. The fix is to match by suffix in `spacingOf`, or have `shortIds` prefix every non-`elk.` key it can't resolve.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/toElk.ts, packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: two option-id normalizations that disagree
- confidence: likely

## With `hierarchyHandling: SEPARATE_CHILDREN`, a cluster's interior ignores the root's direction and algorithm
- where: packages/diagram-elk/src/toElk.ts:105 (toElk, cluster `boxOf`)
- scenario: `elkPlan(graph, { direction: 'right', elkOptions: { 'elk.hierarchyHandling': 'SEPARATE_CHILDREN' } })`. Each compound node is then laid out with its own options, but clusters get only `spacingOf` (spacing and node placement) plus their own padding and minimum, not `elk.direction` or `elk.algorithm`. Every cluster's contents come out in ELK's default direction (DOWN) inside a RIGHT-running diagram. `ElkLayoutOptions.elkOptions` invites the override, and `minimumTransposed` already handles the non-INCLUDE_CHILDREN case, so this input is reachable. Under separate handling, the per-level options a cluster needs should be inherited too.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/toElk.ts
- size: line
- cause: only spacing options inherited per level
- confidence: likely

## Files read
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 6 findings, files read: 5 -->
