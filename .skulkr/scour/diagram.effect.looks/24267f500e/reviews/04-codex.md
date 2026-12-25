## Forward lanes wires cannot detour around a cluster between adjacent columns
- where: packages/diagram/src/effect/lanesRoutes.ts:97 (laneCourse)
- scenario: A cluster around a side stage extends into the gap between two adjacent columns. A forward wire between unclustered stages in those columns crosses that part of the cluster. The router checks only strictly intermediate columns, so it returns no detour even though the cluster wall was registered.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts
- size: function
- cause: endpoint columns excluded from forward obstacle checks
- confidence: likely

## Lanes checks label clearance using a different font from the rendered label
- where: packages/diagram/src/effect/lanesRoutes.ts:270 (routeWires)
- scenario: A lanes consumer increases the edge label font size through its theme. The clearance pass builds an unthemed scene and finds a position for the smaller default label, which can overlap a stage or another label when the themed scene draws the larger text.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: function
- cause: measurement scene omits the selected theme
- confidence: sure

## Stored look routes compare a multi-site port's default position
- where: packages/diagram/src/effect/lookRoutes.ts:60 (wireEnds)
- scenario: In lanes, a decision diamond's second exit can use either its top or bottom site. When a layout change shifts the approach of a wire enough to switch sites while the port's default point stays fixed, the saved waypoint check still succeeds even though the drawn endpoint moved.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lookRoutes.ts
- size: function
- cause: endpoint lookup bypasses the router's site selection
- confidence: sure

## Rack collapse drops an explicit label from the through wire
- where: packages/diagram/src/effect/rack.ts:117 (rackWires)
- scenario: Give the through exit wire of the standard source → decision → blur → mix skip shape an explicit label such as “high quality”. The default rack collapses the decision, removes that wire, and creates an unlabeled through edge even though the wire still has a visible replacement.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts
- size: line
- cause: synthetic through edge omits the authored label
- confidence: sure

## Rack skip detection can collapse a control output into a data bypass
- where: packages/diagram/src/effect/mainChain.ts:74 (skipDecisions)
- scenario: A decision takes an image, forwards an image to the next stage, and sends a control value to a later stage. The decision matches the skip shape by position alone. Rack replaces the control connection with a skip arc colored and typed as the incoming image, even though the output carries a different value and does not bypass the image processing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: skip detection ignores wire types
- confidence: sure

## Placement misses a valid gap between grid samples
- where: packages/diagram/src/effect/place.ts:27 (freeSpot)
- scenario: In a 400 × 128 view, place an 80 × 80 box with existing boxes covering x=24–81 and x=209–376 at y=24. With 24 units of clearance, x=105 and y=24 fit exactly. The only row samples x=104 and x=112 on either side and sends the new box outside the view.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/place.ts
- size: function
- cause: fixed step skips feasible positions
- confidence: sure

## Vertical rack decisions still use horizontal signal ports
- where: packages/diagram/src/effect/rack.ts:201 (rack)
- scenario: Draw a rack in the down direction with a diamond decision and skip collapse disabled. Ordinary stages enter at the top and leave at the bottom, but the decision still takes its data input on the left and puts its main exit on the right. The vertical main signal consequently bends around the decision.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolParts.ts, packages/diagram/src/effect/symbols.ts
- size: design
- cause: symbol geometry ignores the supplied flow direction
- confidence: sure

## Hand-routed lanes wires retain label stations computed for the old route
- where: packages/diagram/src/effect/lookRoutes.ts:84 (applyLookRoutes)
- scenario: Add a waypoint that takes a labeled lanes wire around a different side of a stage. The edge keeps the old automatic world-space label anchor and signed offset, so the label is placed near the projection of an obsolete station, where it can cover the stage the new wire goes around.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lookRoutes.ts
- size: function
- cause: automatic label placement survives route replacement
- confidence: sure

## Files read

packages/diagram/src/effect/lanesFixture.ts
packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 8 findings, files read: 8 -->
