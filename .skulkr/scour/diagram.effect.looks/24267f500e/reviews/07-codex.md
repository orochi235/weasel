## Lane label placement can put labels beyond the chart's left or right edge
- where: packages/diagram/src/effect/lanesRoutes.ts:325 (placeLaneLabels)
- scenario: Draw a labeled manual route out to the right of a lanes chart and back, with its midpoint well beyond the rightmost stage. The midpoint label can be accepted wholly outside the lane backgrounds. The chart boundary check is meant to keep labels within the chart and currently checks only the top and bottom.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing horizontal chart bounds
- confidence: sure

## Two collapsed skips into different typed inputs share one rack port
- where: packages/diagram/src/effect/rack.ts:181 (portsOf)
- scenario: Use the chain A → Q1 → B → Q2 → C → D, with Q1 passing image and Q2 passing mask, and give both decisions a skip to D on separate inputs of their respective types. Both decisions collapse. Both arcs end at D's single `~skip-in` port, whose type comes from the first arc, so the mask arc appears to enter the image port and the two target inputs are indistinguishable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one synthetic inlet per stage
- confidence: sure

## Reapplying a manual lanes route cannot recover a label the default route dropped
- where: packages/diagram/src/effect/lookRoutes.ts:95 (applyLookRoutes)
- scenario: Start with a densely packed lanes chart whose labeled wire exhausts the gap-widening attempts and loses its label. Drag that wire through an open part of the chart with ample room for the label. The editor reapplies label placement, but the wire stays unlabeled because the data passed to `placeLaneLabels` already had its label text deleted.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts, packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: placement failure deletes label text before route edits are applied
- confidence: sure

## Collapsed rack arcs can pass through the stages they skip
- where: packages/diagram/src/effect/rack.ts:236 (rack)
- scenario: In the skip fixture, give the skipped blur stage several parameter rows so it is much taller than src and mix. Chain layout centers the three boxes and supplies no via points for an edge with both endpoints on the line. The arc uses only the endpoints and their normals, so it does not move outward to clear the taller blur box and can run through it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/chainRoutes.ts
- size: design
- cause: no obstacle clearance for on-chain arcs
- confidence: sure

## Lanes routes draw self-wires through the stage body
- where: packages/diagram/src/effect/lanesRoutes.ts:285 (routeWires)
- scenario: Load a pipeline with an ordinary stage and a self-wire between its image output and image input, one of the validation problems the look still draws. The output is on the right and the input on the left. The lanes router skips the course for this wire, and the edge router's loop handling is bypassed because both ports are named. With the straight router the warning wire crosses the stage from right to left instead of looping outside it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: named self-wires bypass both loop-routing paths
- confidence: sure

## Automatic lane labels can cover their own cluster heading
- where: packages/diagram/src/effect/lanesRoutes.ts:360 (placeLaneLabels)
- scenario: Route a wire within a titled cluster up near the heading, leaving its label on automatic placement. A candidate covering the title can pass the stage and other-wire checks, because the cluster membership exemption drops both the box and its heading from the obstacles. The box needs the exemption so internal wires can be labeled inside it, but the heading still needs clearance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cluster interior and heading share one exemption
- confidence: sure

## Collapsing a rack decision discards the label on its incoming wire
- where: packages/diagram/src/effect/rack.ts:111 (rackWires)
- scenario: Give the src-to-q wire in the skip fixture the label "original image" and leave collapse enabled. The incoming wire is removed and each replacement copies only its outgoing exit's label. The authored signal label disappears, even when neither exit has an explicit wire label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: replacement edges ignore the incoming label
- confidence: sure

## Files read
packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts
<!-- done: 7 findings, files read: 7 -->
