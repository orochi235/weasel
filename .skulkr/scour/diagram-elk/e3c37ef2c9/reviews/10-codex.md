## Live ELK layout loses the real node box when routing around margins
- where: packages/diagram-elk/src/elkPlan.ts:147 (elkPlanner)
- scenario: Lay out a diagram with an unnamed edge entering a node with a large asymmetric margin through `DiagramView.layout(elkPlanner())`. The live path calls `plannerPlan` first, which replaces bounds and removes margin metadata. The adapter then receives this footprint as its original graph, so `boxOf` cannot pull the route onto the actual box or use its faces for port selection. The same graph passed to `elkPlan` directly retains the box and does both.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layout.ts, packages/diagram/src/live.ts, packages/diagram/src/footprint.ts
- size: design
- cause: planner boundary discards original geometry before the adapter sees it
- confidence: sure

## Port inference can send a bent route back across its endpoint node
- where: packages/diagram-elk/src/elkPlan.ts:240 (endPorts)
- scenario: Use a custom rectangular node with only a west port and let ELK approach its unnamed end from the east. If the last bend is east of the box at mid-height, `endPorts` falls back to the west port when it finds no port on the east face. The output keeps the eastern waypoint, while applying the plan names the west port. The rendered last segment crosses the entire node. An inferred port should preserve a clear approach, or the approach needs rerouting when a port on the opposite face is selected.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/toElk.ts
- size: function
- cause: nearest-port fallback ignores the final segment's approach
- confidence: sure

## A corner attachment always breaks face ties in favor of option order
- where: packages/diagram-elk/src/elkPlan.ts:291 (faceOf)
- scenario: A margin makes a horizontal incoming leg run just above a node, so `pulledOnto` jogs to its top-right corner and the last leg enters that corner horizontally from the right. With default compass ports, `faceOf` picks top on the coordinate tie and names the north port despite the eastward approach. The last leg's direction should resolve the tie so the east port is preferred.
- evidence: read
- severity: low
- size: function
- cause: corner face inferred from position alone
- confidence: sure

## Separately laid-out clusters lose the model-order options
- where: packages/diagram-elk/src/toElk.ts:140 (toElk)
- scenario: Give a layered cluster an explicit member order and set `elk.hierarchyHandling` to `SEPARATE_CHILDREN`. Its children are sorted in the input, but the model-order strategy and force flag are added solely to the root after the options for each separately laid-out compound graph have already been computed. ELK can therefore reorder the cluster's rank during crossing minimization. The independent layout of the ordered cluster needs those controls too.
- evidence: read
- severity: medium
- size: function
- cause: derived model-order options added after inheritance
- confidence: likely

## The package README gives outdated instructions for ordered clusters
- where: packages/diagram-elk/src/toElk.ts:114 (toElk)
- scenario: A caller reads the README to decide whether to pass a cluster's `ordered` member list. The README says the adapter ignores the list under elkjs 0.12. The adapter sorts the compound node's children and enables ELK model order at the root, and the ordered-cluster test verifies a rank follows the requested order. The table should describe the implemented support.
- evidence: read
- severity: low
- fix: packages/diagram-elk/README.md
- size: line
- cause: README predates model-order support
- confidence: sure

## A returned label without a position is treated as placed at the graph origin
- where: packages/diagram-elk/src/fromElk.ts:46 (fromElk)
- scenario: Supply an `ElkRunner` that returns a route and leaves its input label object intact because it does not lay out labels. This is valid under the runner type, where label coordinates are optional. The adapter invents an origin-based label box and projects its center onto the route, often moving the label from the middle to the first segment. A label without a returned position should leave the diagram's default placement in effect.
- evidence: read
- severity: low
- size: line
- cause: absent coordinates default to zero
- confidence: sure

## ELK routes a named port from its primary site while the diagram can draw it from another side
- where: packages/diagram-elk/src/toElk.ts:168 (leafOf)
- scenario: Use a port with a primary site on the bottom and an alternate site on the top, as exercised by the diagram port tests. When a named edge approaches the node from above, the diagram's `resolveEnd` can choose the alternate site. The ELK graph has only the primary fixed site, so the plan can bring a route around to the bottom or keep labels and bends for an attachment different from the one used by the diagram. Layout and rendering need to agree on the site for the edge.
- evidence: read
- severity: medium
- fix: packages/diagram-elk/src/elkPlan.ts, packages/diagram/src/edge.ts
- size: design
- cause: named ELK attachment collapses a multi-site port to its primary anchor
- confidence: sure

## Port inference leaves the plan's full route inconsistent with the applied route
- where: packages/diagram-elk/src/elkPlan.ts:197 (planFrom)
- scenario: Two automatic orthogonal edges leave different x positions on the bottom face of the same box. With the default compass ports both can be assigned the centered south port. The full routes and label projections still use ELK's two original x positions, while applying the plan joins the actual centered port directly to the unchanged first bends. An originally vertical first leg can become diagonal, and consumers of `plan.routes` see a different line from the one drawn after applying the same plan.
- evidence: read
- severity: medium
- size: function
- cause: ports are selected after routes and labels are finalized
- confidence: sure

## Files read

packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 8 findings, files read: 5 -->
