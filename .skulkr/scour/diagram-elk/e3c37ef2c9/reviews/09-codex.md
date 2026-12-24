## Live ELK layouts lose the real box when pulling routes through margins
- where: packages/diagram-elk/src/elkPlan.ts:149 (elkPlanner)
- scenario: Pass the documented elkPlanner() to DiagramView.layout for nodes with port-label margins. The live runner calls plannerPlan, which strips margins while converting the graph to footprints before calling ElkPlanner.plan. The inner elkPlan then treats those footprints as the original graph, so planFrom cannot pull route ends onto the real boxes and classifies unnamed ports against footprint faces. Calling elkPlan on the same original graph retains the real boxes for both operations.
- evidence: read
- severity: medium
- fix: packages/diagram/src/live.ts, packages/diagram/src/layout.ts
- size: design
- cause: nested footprint adaptation loses original bounds
- confidence: sure

## A named port's alternate sites are discarded before ELK routes the edge
- where: packages/diagram-elk/src/toElk.ts:169 (leafOf)
- scenario: Route an edge upward from the named effect-symbol exit whose primary anchor is at the bottom and whose alternate site is at the top, as constructed in packages/diagram/src/effect/symbolParts.ts. With the peer above the symbol, the diagram's edge resolver can use the top site, but ELK only receives the bottom site as FIXED_POS and starts its route there. Applying the plan resolves the named port again using the adjacent waypoint or peer, so it can either retain the unwanted bottom departure or attach at a different point from the one ELK routed.
- evidence: read
- severity: medium
- size: design
- cause: multi-site ports reduced to primary anchors
- confidence: sure

## Port inference can select the wrong side at a margin jog
- where: packages/diagram-elk/src/elkPlan.ts:242 (endPorts)
- scenario: Give a node with default compass ports a left margin and a top margin. An orthogonal route approaching from the left horizontally above the real top edge meets the footprint's left edge. pulledOnto ends the jog at the real top-left corner, where faceOf always breaks the tie in favor of top. The applied route then goes from the north port to a waypoint out in the left margin instead of taking the west port on the approached side. The corner loses the original approach direction.
- evidence: read
- severity: medium
- size: function
- cause: port inference loses the approach face at corners
- confidence: sure

## An unplaced edge label is treated as placed at the origin
- where: packages/diagram-elk/src/fromElk.ts:47 (fromElk)
- scenario: Use the supported elk runner option to lay out the nodes and route a labeled edge while leaving its input label intact with width and height but no x or y. The adapter fabricates a label box at (0, 0), and elkPlan projects its center onto the wire and writes that station, which can be at the end of a long edge. Leaving the label out of the placement would retain the diagram's default midpoint.
- evidence: read
- severity: low
- size: line
- cause: absent label coordinates default to zero
- confidence: sure

## Move tolerance lets ELK publish routes for positions the diagram never applies
- where: packages/diagram-elk/src/elkPlan.ts:191 (planFrom)
- scenario: Use a documented nondefault tolerance of 12 and lay out an existing diagram where ELK moves a node 8 units horizontally. movesFrom omits that move, while planFrom publishes the points and label station from the unfiltered placement. An orthogonal end leg at the planned x can become diagonal after applyLayout resolves its port at the retained x. The same threshold also lets an 8-unit discrepancy on a pinned node bypass the displaced-end check.
- evidence: read
- severity: low
- size: function
- cause: route materialization uses the placement before move filtering
- confidence: sure

## Files read

packages/diagram-elk/src/elkGraph.fixture.ts
packages/diagram-elk/src/elkPlan.ts
packages/diagram-elk/src/fromElk.ts
packages/diagram-elk/src/index.ts
packages/diagram-elk/src/toElk.ts

<!-- done: 5 findings, files read: 5 -->
