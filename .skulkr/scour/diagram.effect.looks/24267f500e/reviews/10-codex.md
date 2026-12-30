## A label can disappear even when there is a clear stretch of wire
- where: packages/diagram/src/effect/lanesRoutes.ts:207 (clearLabel)
- scenario: On a 1,000-unit horizontal route, stages and existing labels can leave a clear slot for the center near x=550 on either side. The search tries x=500 and x=600 but never the slot, and reports failure. For an authored route that is being relabeled, this removes the label even though the route has room.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed sampling at tenths of total route length
- confidence: sure

## A label dropped on the automatic route cannot return after a manual reroute
- where: packages/diagram/src/effect/lookRoutes.ts:95 (applyLookRoutes)
- scenario: In the lanes editor, drag a wire whose label was dropped for lack of room so that it runs through a clear corridor. The wire takes the authored waypoints, but its label stays missing because the relabeling pass receives the already stripped edge from the lanes look.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts, packages/diagram/src/effect/lanes.ts
- size: design
- cause: label text discarded before applying authored routes
- confidence: sure

## Dragging a lanes label can leave it on top of an automatic label
- where: packages/diagram/src/effect/lookRoutes.ts:90 (applyLookRoutes)
- scenario: In a lanes chart with two labeled wires and no authored routes, drag one label onto the other and commit. The editor applies the authored placement after the look chose both automatic placements. With no held route, this function returns without rechecking the automatic label against the authored one. With a held route, the placement pass reserves the authored label's new box and moves or hides the automatic one.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: relabeling depends only on a held route
- confidence: sure

## Automatic labels can sit outside the left or right edge of the lanes chart
- where: packages/diagram/src/effect/lanesRoutes.ts:325 (placeLaneLabels)
- scenario: In the lanes editor, drag a labeled wire's route out past the chart's right edge while keeping the bend between the chart's top and bottom. If the outside part contains the route midpoint and clears the stage and wire boxes, its label is placed beyond the chart even though automatic labels are supposed to stay within it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: chart keep-out boxes only represent vertical bounds
- confidence: sure

## Collapsed skips of different types can share a single typed inlet
- where: packages/diagram/src/effect/rack.ts:181 (portsOf)
- scenario: Put two skip decisions on the same main line with a format converter between them. Both skip to the downstream merge stage, the first to an image input and the second to a mask input. Each skip independently satisfies the collapse conditions. Both arcs are sent to the same synthetic inlet, whose type comes from the first arc, so the second arc is drawn into an inlet of the wrong type.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one synthetic inlet per stage keyed independently of the target port
- confidence: sure

## Collapsing a decision removes an explicit label on its incoming wire
- where: packages/diagram/src/effect/rack.ts:117 (rackWires)
- scenario: Label the wire feeding a collapsible decision “calibrated image” and leave its through exit unlabeled. With collapse enabled, the incoming wire is removed and neither replacement carries that label, even though the through edge still carries the same signal from the original source. Turning collapse off brings the label back.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the replacement through edge takes text only from the outgoing wire
- confidence: sure

## Files read

packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 6 findings, files read: 7 -->
