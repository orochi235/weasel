## Live ELK plans lose the real node box when routing around margins
- where: packages/diagram-elk/src/elkPlan.ts:149 (elkPlanner)
- scenario: Pass elkPlanner() to a live diagram with a margin around a node and an unnamed edge. live.ts calls plannerPlan before invoking the adapter, and planWithMargins strips the margin and replaces the bounds with the footprint. The adapter then passes that already-expanded graph as the original graph to elkPlan, so boxOf cannot recover the real box. A route that needs a jog from the footprint to the real box loses that jog, and implicit port selection uses the footprint faces. Calling elkPlan directly on the same graph preserves the real box for both operations.
- evidence: read
- severity: medium
- fix: packages/diagram/src/live.ts, packages/diagram/src/layout.ts, packages/diagram/src/footprint.ts
- size: design
- cause: the live planner boundary discards original bounds before the adapter can use them
- confidence: sure

## The ELK adapter accepts and silently ignores grid settings
- where: packages/diagram-elk/src/elkPlan.ts:37 (ElkLayoutOptions)
- scenario: A caller can pass a valid grid configuration with columns and item spans to elkPlan or elkLayout. The adapter returns the same layout as when the configuration is absent. The ELK-specific options type should exclude grid settings just as it excludes chain settings.
- evidence: read
- severity: low
- fix:
- size: design
- cause: algorithm-specific grid options leak through LayoutOptions
- confidence: sure

## Cluster member lists can be ignored during ELK conversion
- where: packages/diagram-elk/src/toElk.ts:107 (toElk)
- scenario: Give a graph a cluster with members ['a', 'b'] and give those nodes ordinary bounds with no optional cluster field. GraphCluster declares both nodes inside, a shape used by diagram layout fixtures such as grid.test.ts. toElk puts both nodes at the root and emits an empty cluster, leaving no compound placement around its declared members.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment is read only from the optional node-side field
- confidence: sure

## Returned routes can end away from the ports selected by the same plan
- where: packages/diagram-elk/src/elkPlan.ts:193 (planFrom)
- scenario: Lay out one node with several outgoing unnamed edges so ELK fans their starts along its bottom face. The plan records the different ELK start points in routes and assigns all those starts the same default south port in ports. Applying the plan draws those edges from the south port, so routes is observably different from the end-to-end polyline the returned ports and waypoints describe. A caller drawing or hit-testing from routes uses different geometry from a caller applying the same plan.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: end-to-end routes are recorded before endpoint port selection
- confidence: sure

## Files read

packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 4 findings, files read: 5 -->
