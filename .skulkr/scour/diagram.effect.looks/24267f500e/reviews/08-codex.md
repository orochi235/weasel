## A hand route cannot restore a label dropped by the automatic lanes route
- where: packages/diagram/src/effect/lookRoutes.ts:81 (applyLookRoutes)
- scenario: In a one-lane chart, use a short label tall enough that neither side of the automatic horizontal wire fits inside the lane. Draw the wire with a vertical segment in the gap, where the same label can fit beside it. The automatic layout has removed the label text from built.data.edges. The rebuild passes only those edges to placeLaneLabels, so it never tries to fit the original text on the new route.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: design
- cause: automatic label suppression discards source text before rerouting
- confidence: sure

## Lanes can place automatic wire labels outside the left or right edge of the chart
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (placeLaneLabels)
- scenario: Draw a lanes wire by hand out past the right edge of the lane backgrounds and back, with its midpoint well beyond the boundary and at an interior lane height. The label can be placed entirely off the chart because the outside keep-out rectangles test only the top and bottom. The same applies to a wire drawn out to the left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing horizontal chart bounds
- confidence: sure

## Lanes permanently drops labels that need vertical room
- where: packages/diagram/src/effect/lanesRoutes.ts:364 (placeLaneLabels)
- scenario: Draw a one-lane, two-stage pipeline with one labeled wire and a theme whose edge label font is 64px, leaving the stage and lane fonts at their defaults. The lane is 48px tall, and the measured label box is taller. Every candidate hits the top or bottom keep-out area. The placement reports only a failed edge index, and the retry in lanes adds width on every round even though enough vertical padding would let the label fit alongside the wire.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: design
- cause: label retries can grow column gaps only
- confidence: sure

## Collapsed skips to different inputs of one stage share a single synthetic inlet
- where: packages/diagram/src/effect/rack.ts:127 (rackWires)
- scenario: On S → Q1 → A → Q2 → B → C, send Q1's skip to one auxiliary input on C and Q2's skip to another, both compatible with their respective output types. Both arcs end at the same synthetic port. The scene shows no distinction between the two receiving inputs, and when the types differ the shared port advertises only the first arc's type.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one synthetic skip inlet per stage
- confidence: sure

## A feedback wire can cut through another stage in its source column
- where: packages/diagram/src/effect/lanesRoutes.ts:177 (waypointsOf)
- scenario: Use the straight router with three lanes and a cycle A → M → B → A in the middle lane. Give M ports in all three lanes, and feed a wide upper-lane stage U from an upper-lane output on M, so U shares B's column. M blocks both inner lane edges, and the outer-edge tie sends the feedback wire over the top. Its first straight segment runs diagonally from the narrower B's output to the right edge of U's column at the top track. It crosses U's box before reaching the edge. The turn should start after the wire has left all the ink in B's column.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: backward turn starts at port rather than outside the column
- confidence: sure

## A vertical rack skips the minimum corner clearance for a single side port
- where: packages/diagram/src/effect/rack.ts:215 (rack)
- scenario: Draw a vertical rack with an ordinary one-line stage on its main chain and one auxiliary input on its side. Its only side port sits halfway down the box. With the default 12px font and 8px vertical padding on each side, the title-only box is shorter than the 48px required for 24px clearance to each corner. roomFor computes 48px, but the early return discards that minimum.
- evidence: read
- severity: low
- fix:
- size: line
- cause: horizontal sizing shortcut also applied to height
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
