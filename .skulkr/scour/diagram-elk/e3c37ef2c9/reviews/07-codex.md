## Live ELK plans leave free route endpoints on node margins
- where: packages/diagram-elk/src/elkPlan.ts:149 (elkPlanner)
- scenario: Lay out an ordinary unnamed edge between nodes with label margins through DiagramView.layout(elkPlanner()). The live path calls plannerPlan first, which replaces each node with its footprint and removes its margin. The nested elkPlan then sees that footprint as the real box, so boxOf never pulls the ELK endpoints onto the actual nodes. plannerPlan converts the moves back but leaves routes, waypoints and port selection as computed against the footprint. Calling elkPlan on the original graph pulls the same endpoints onto the real boxes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/live.ts, packages/diagram/src/layout.ts
- size: design
- cause: planner receives footprints before its own margin handling
- confidence: sure

## Inferred ports can make an orthogonal ELK route diagonal
- where: packages/diagram-elk/src/elkPlan.ts:200 (planFrom)
- scenario: A box fans out to several targets through unnamed ends. ELK can leave its bottom face off center, then turn sideways at the first bend. The plan keeps that bend and selects the default south port at the center of the face. Applying the ports and waypoints draws the first leg diagonally from center to the old bend, while the returned route still runs vertically from ELK's original departure point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inferred port substitution leaves ELK endpoint geometry unchanged
- confidence: sure

## ELK fixes a multi-site port at its primary site even when the diagram uses another
- where: packages/diagram-elk/src/toElk.ts:168 (leafOf)
- scenario: Give a named port a primary site on the west side of a node and an alternate site on its east side, then route an edge from that port to a node on the east. ELK receives only the west site. The diagram's endpoint resolver can select the east site for the same port ID, leaving ELK's west-side approach waypoints attached to the east-side endpoint. The router and renderer need to agree on a site for the laid-out route.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram/src/edge.ts
- size: design
- cause: fixed port encoding drops alternate attachment sites
- confidence: sure

## Edges between a cluster and its own member never reach ELK
- where: packages/diagram-elk/src/toElk.ts:55 (drawnEdges)
- scenario: Create a diagram with an edge from a cluster boundary to a node inside the cluster and pass buildGraph's result to elkPlan. expandClusterEdges drops that edge to avoid introducing member-to-member rank constraints. drawnEdges can reconstruct an original edge only from surviving stand-ins, so ELK never receives this drawn connection and cannot supply a route or label position for it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts, packages/diagram/src/cluster.ts
- size: design
- cause: drawn connectivity is reconstructed from a lossy ranking graph
- confidence: sure

## An incoming-only section chain can be stitched in the wrong order
- where: packages/diagram-elk/src/fromElk.ts:56 (sectionOrder)
- scenario: A caller-supplied ElkRunner returns three sections A, B and C in array order C, B, A, where B declares incoming A and C declares incoming B. Outgoing section lists are optional. The reader finds A, follows no outgoing link and appends C then B. The resulting route jumps from A to C and ends on B instead of reaching the target at the end of C.
- evidence: read
- severity: low
- fix:
- size: function
- cause: traversal uses outgoing links alone
- confidence: sure

## Files read

packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 5 findings, files read: 5 -->
