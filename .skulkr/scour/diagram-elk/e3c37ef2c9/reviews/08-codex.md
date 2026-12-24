## Live ELK runs leave route ends on the footprints of nodes with margins
- where: packages/diagram-elk/src/elkPlan.ts:149 (elkPlanner)
- scenario: Pass elkPlanner() to DiagramView.layout for an edge entering a node with a top label margin. The live path calls plannerPlan first, which grows the node and removes margin before calling the planner. The planner calls elkPlan on that footprint, so planFrom's boxOf cannot see the real box. Moves are translated back by the outer plannerPlan, while the route ends and port-face selection still use the footprint. The same graph passed directly to elkPlan carries the route onto the real box.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layout.ts, packages/diagram/src/live.ts
- size: design
- cause: live planner receives only the footprint graph
- confidence: sure

## An orthogonal jog into the upper-left corner picks the top port from a leftward approach
- where: packages/diagram-elk/src/elkPlan.ts:242 (endPorts)
- scenario: In the margin-jog test's geometry, b has footprint origin (0, 200), its box begins at (40, 230), and ELK arrives vertically at (10, 200). pulledOnto adds (40, 200) as its last waypoint and meets the corner at (40, 230), so top is appropriate in that case. Rotate the approach so ELK runs horizontally into the footprint at (0, 210). The jog goes via (0, 230) and enters the same corner horizontally from the left. faceOf still picks top, and the applied polyline switches to the top-center port instead of the left-center port.
- evidence: read
- severity: medium
- size: function
- cause: corner tie ignores the direction of the final segment
- confidence: sure

## Unplaced edge labels are interpreted as boxes at the origin
- where: packages/diagram-elk/src/fromElk.ts:46 (fromElk)
- scenario: An injected ElkRunner returns routed sections and leaves the input label objects intact, as a runner that only lays out nodes and routes can do with the declared ElkNode type. The input labels have sizes and no coordinates. fromElk manufactures (0, 0), and planFrom projects that fabricated box center onto the route, typically putting the label near an endpoint. The plan should omit the label position so diagram placement can take over.
- evidence: read
- severity: low
- size: line
- cause: missing label coordinates default to zero
- confidence: sure

## Fixed ELK ports ignore the alternate sites the renderer can choose
- where: packages/diagram-elk/src/toElk.ts:168 (leafOf)
- scenario: Give a source the same named exit used in diagram's edge tests and effect symbols, with its primary site at bottom center and an alternate at top center. Lay its target above it. ELK is given a fixed port at the bottom and routes around the node to reach the target. When the rendered edge aims at a waypoint above the source's top, resolveEnd can choose the top site for that same port ID. The first leg then starts at a different point from the one ELK routed for and can cut across geometry the original route avoided.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram/src/edge.ts
- size: design
- cause: the ELK adapter carries a port ID without its resolved site
- confidence: likely

## Files read

packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 4 findings, files read: 5 -->
