# diagram-elk findings

## endPorts judges the face an edge met against the footprint, while the route end was pulled onto the real box
- where: packages/diagram-elk/src/elkPlan.ts:232 (endPorts → nearest)
- scenario: a node with a `margin` (say a 200×40 box with a 60-unit label margin above, none below) and no port named by the edge. ELK ends the route on the footprint's top; `pulledOnto` moves it down to the real box's top at (box.x+20, box.y). `nearest` then builds `box` from `graph.node(id)`, which is the footprint node (`elkPlanOf` hands `planFrom` the laid graph), so `faceOf` measures the point against the footprint's sides: 60 to top, 40 to bottom, 32 to left (footprint left margin 12) → `left`. Only the left port is on that "face", so the edge is given the left port though it meets the top face, and the diagram draws the wire across to the left side. The face test should use the real box (`boxOf(id)` when the node has a margin), the same frame the route end and the re-anchored port points are in.
- evidence: read (footprint.ts confirms ports are re-anchored at the real box's points inside the grown bounds; planFrom passes the laid graph to endPorts)
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: footprint box used where the real box is meant
- confidence: likely

## An authored edge still goes to ELK as a routed edge, so ELK reserves room for it in every rank it crosses
- where: packages/diagram-elk/src/toElk.ts:118 (toElk, elkEdges)
- scenario: an edge with `authored: true` spanning several ranks. `GraphEdge.authored` says layout "keeps no room for it in the ranks it crosses", and `layered` skips such an edge's dummy chain (`layered/expand.ts:182`). `toElk` only drops its label; the edge itself is handed to ELK, which inserts a dummy node per crossed layer and spaces the real nodes around them, so ELK lays the same graph out wider than `layered` and leaves gaps for a route `planFrom` then discards (`edge.authored` → `continue`). It should be left out of ELK's edges once it crosses a rank (or kept only for ranking with no space, e.g. a priority/no-dummy setting), matching `layered`.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts
- size: function
- cause: authored decision answered differently from layered
- confidence: likely

## Spacing options passed by a short suffix id never reach the clusters
- where: packages/diagram-elk/src/toElk.ts:174 (spacingOf), packages/diagram-elk/src/elkPlan.ts:84 (shortIds)
- scenario: `elkPlan(graph, { elkOptions: { 'spacing.edgeNode': '30' } })` (ELK takes any dotted suffix, as `shortIds`' own doc says). `shortIds` rewrites only keys naming one of the derived options, so this key stays `spacing.edgeNode`; `spacingOf`'s regex requires an `elk.` or `org.eclipse.elk.` prefix, so it is not copied into each compound node's options. Since ELK reads spacing per compound node, the option applies at the top level and silently not inside any cluster, while the same option written `elk.spacing.edgeNode` applies everywhere.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/toElk.ts
- size: line
- cause: prefix-only match on suffix-form ids
- confidence: likely

## With `elk.edgeRouting: SPLINES`, spline control points are read as a polyline route
- where: packages/diagram-elk/src/fromElk.ts:48 (fromElk)
- scenario: `elkOptions: { 'elk.edgeRouting': 'SPLINES' }`, which `ElkLayoutOptions.elkOptions` invites ("a way through to everything else ELK takes"). ELK then answers each section's `bendPoints` as Bézier control points, not points on the curve. `fromElk` concatenates start, bend points and end as a polyline, so `routes`/`waypoints` run through control points off the drawn curve, and label points are projected onto that wrong polyline. `pulledOnto` also leaves every non-axis-aligned end leg at the footprint, so with SPLINES or POLYLINE a node with a margin gets wire ends a margin short of its box.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/fromElk.ts, packages/diagram-elk/src/elkPlan.ts
- size: function
- cause: routing mode not considered when reading sections
- confidence: likely

## A cluster's `ordered` member order is dropped
- where: packages/diagram-elk/src/toElk.ts:128 (toElk, boxOf/root children)
- scenario: a cluster with `ordered: ['b', 'a']` (set for a cluster that reorders, "the order a layered layout keeps them across every rank"). `toElk` emits each compound node's children as nested clusters first, then leaves in graph order, and sets no model-order option, so ELK's crossing minimization is free to place `a` before `b`; `layered` keeps the given order. The order should be written as the children's order with `elk.layered.considerModelOrder.strategy`/`crossingMinimization.forceNodeModelOrder` on that cluster.
- evidence: read
- severity: low
- fix: packages/diagram-elk/src/toElk.ts
- size: function
- cause: graph field ignored on the ELK path
- confidence: likely

## Files read
packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 5 findings, files read: 5 -->
