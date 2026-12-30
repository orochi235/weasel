## Rack merges skip inlets that carry different types
- where: packages/diagram/src/effect/rack.ts:181 (portsOf)
- scenario: Build a main line A → Q1 → B → Q2 → C → End. Q1 skips to End's image input, Q2 skips to End's mask input, and B converts image to mask. Both decisions qualify for collapse. Both arcs enter the same synthetic port, which takes Q1's image type, so the mask arc terminates at a port labeled with the wrong type and the drawing loses the distinction between the two destinations.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts, packages/diagram/src/effect/rack.test.ts
- size: function
- cause: one synthetic inlet per stage
- confidence: sure

## Skip collapse hides a decision that receives a different type than it emits
- where: packages/diagram/src/effect/mainChain.ts:127 (skipDecisions)
- scenario: In the rack skip fixture, declare the decision input as mask while leaving the incoming source output, both decision outputs and their destinations as image. The looks draw type-invalid wires for diagnosis. The collapse compares the incoming source's image type to the exit types and hides the decision, replacing the invalid image-to-mask connection with image-to-image edges that retain warning styling but conceal the actual mismatch.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts, packages/diagram/src/effect/rack.test.ts
- size: line
- cause: incoming destination type unchecked
- confidence: sure

## A rack shortcut into a shared main input runs through the stage it bypasses
- where: packages/diagram/src/effect/rack.ts:145 (tapped)
- scenario: Wire A → B → C and also A → C using A's same output and C's same `many: true` input. The rack keeps A, B and C on the main line, and the shortcut connects two centerline ports with no waypoints. The Bézier stays on the centerline through B. The extra feed needs a route around B.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts, packages/diagram/src/chainRoutes.ts
- size: design
- cause: shortcuts into main inputs receive no detour
- confidence: sure

## A single side port on a vertical rack sits too close to the corners
- where: packages/diagram/src/effect/rack.ts:215 (rack)
- scenario: Draw a title-only rectangular stage in a vertical rack with one side control input. The stage's natural height is one text line plus 16 units of padding, below the 48 units needed to keep the centered port 24 units from either corner. The early return drops the height floor for exactly one port.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/rack.ts, packages/diagram/src/effect/rack.test.ts
- size: line
- cause: minimum extent skipped for one port
- confidence: sure

## A hand-drawn lane route cannot recover an automatically dropped label
- where: packages/diagram/src/effect/lookRoutes.ts:95 (applyLookRoutes)
- scenario: Give a wire a long label in a dense lane chart where the automatic placement drops it. Then route that wire by hand through an open stretch of the chart wide enough for the label. The second placement pass starts with the look's already-filtered edges, so the rerouted edge has no label text to place even though its new route has room.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lookRoutes.ts, packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: label placement runs on edges with label text removed
- confidence: sure

## Automatic lane labels can extend beyond the chart horizontally
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (placeLaneLabels)
- scenario: In the lanes editor, bend a labeled wire left of the chart at a height with space above and below it. The replacement label can sit near the midpoint of the detour, past the lane backgrounds' left edge. The placement pass excludes space above and below the lanes but accepts a box wholly or partly beyond either horizontal edge.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts, packages/diagram/src/effect/lanes.labels.test.ts
- size: function
- cause: keep-out strips omit left and right
- confidence: sure

## The avoid router drops lane corridor waypoints
- where: packages/diagram/src/effect/lanesRoutes.ts:295 (routeWires)
- scenario: Draw three same-type stages A → B → C with an additional A → C wire, using `lanes(pipeline, { router: 'avoid' })` and `diagramScene`. The lane planner reserves a corridor around B, but publishes its stops as `routed`. The avoid edge builder omits that field, and a static scene has no stored avoid route, so the router falls back to a straight horizontal orthogonal leg through B.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: corridor stops encoded as bends the avoid router discards
- confidence: sure

## Lane label placement skips clear gaps between its sample points
- where: packages/diagram/src/effect/lanesRoutes.ts:207 (clearLabel)
- scenario: On a 1,000-unit horizontal wire, arrange neighboring stage boxes above and below it so the only clear stretch beside it runs from x=510 to x=590. A 30-unit label fits centered at x=550. The search tests x=500 and x=600 on both sides, skips the gap entirely, and reports failure. A hand-routed lanes edge gets only this placement pass, so its label disappears even with room.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/lanesRoutes.ts, packages/diagram/src/effect/lanes.labels.test.ts
- size: function
- cause: fixed arc-length samples
- confidence: sure

## Files read

packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 8 findings, files read: 7 -->
