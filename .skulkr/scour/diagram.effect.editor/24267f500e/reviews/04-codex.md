## Reconnecting to the same port erases hand-set routes
- where: packages/diagram/src/effect/edit.ts:103 (reconnectWire)
- scenario: Call `reconnectWire` for an existing wire with its current destination. Both endpoints remain identical, but routing for the wire is pruned from the node graph and every look. Its routes should stay attached when the ends do not change.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: function
- cause: unconditional route invalidation
- confidence: sure

## The rack offers reconnect targets for synthetic edges that cannot be edited
- where: packages/diagram/src/effect/editorHandlers.ts:90 (editHandlers)
- scenario: Collapse a skip decision in rack and drag the destination handle on its synthetic through edge onto a free compatible input. The preview can snap to the input using the through edge's displayed source. On release, the handler finds no underlying wire ID and silently drops the edit. The synthetic edge should offer no reconnect targets.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: line
- cause: missing wire mapping treated as an ordinary connect
- confidence: sure

## A picked unnamed wire can transfer selection to a different wire
- where: packages/diagram/src/effect/editorPicks.ts:41 (useEditorPicks)
- scenario: With controlled `selected={null}`, pick the first of two unnamed wires. Replace the document with one produced by removing the first wire's destination stage through `removeStages`. The second wire inherits scene ID `~wire:0` and becomes picked, so Delete now removes the unrelated surviving wire. Clear the pick when its original wire disappears.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts, packages/diagram/src/effect/editorPicks.ts
- size: design
- cause: position-based edge ID used as persistent selection identity
- confidence: sure

## A lane drag can move a different lane after a document update
- where: packages/diagram/src/effect/editorReorder.ts:111 (laneMove)
- scenario: Start dragging the second of three lanes to the final gap. While the pointer is down, the parent removes the stages corresponding to the first lane. At release the reorder reports the original index 1, which now names the last lane. The dragged lane stays first. Resolve the drag against the lane ID and the captured gap, or cancel it when that sequence changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorReorder.ts
- size: function
- cause: press-time indices applied to the current lane list
- confidence: sure

## A stage drag lands in the wrong gap when another stage is inserted mid-drag
- where: packages/diagram/src/effect/editorReorder.ts:78 (stageMove)
- scenario: In a compatible main chain S–A–B–C–D, drag A to the gap between C and D. The parent inserts X before B while the drag is active. The captured gap index 4 now points before C, so the pipeline puts A between B and C. Preserve the destination by identity or invalidate the stale drag.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorReorder.ts
- size: function
- cause: press-time gap index resolved against the current stage list
- confidence: sure

## A fork gives its same-type exits indistinguishable pointer targets
- where: packages/diagram/src/effect/glyphs.ts:171 (fork)
- scenario: Draw the image palette's Yes/No decision as a fork and drag from a sink's image input back to either exit. Both compatible exits occupy exactly the same point, and the target resolver breaks the tie by iteration order. Repeating the gesture cannot connect the other exit, even though both outputs can legally feed the sink.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/glyphs.ts, packages/diagram/src/connectTargets.ts
- size: design
- cause: coincident compatible ports with no endpoint chooser
- confidence: sure

## Step cut labels overlap along a row
- where: packages/diagram/src/effect/glyphs.ts:51 (stepAlong)
- scenario: Render a four-band step with cuts 1000, 2000 and 3000 in the default row direction. The text centers are only 11.2 units apart in the 56-unit-wide symbol, and all three labels start at the same height. The labels overlap and are unreadable. Size or place the labels so adjacent cuts remain legible.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/glyphs.ts
- size: function
- cause: fixed width and a shared label baseline
- confidence: sure

## Image decisions silently compare an array when the test port takes many wires
- where: packages/diagram/src/effect/image/evaluators.ts:77 (decision)
- scenario: Give the palette's Decision a `many: true` numeric test input and send it two oscillator values that are both positive. The runner supplies an array, and the relational comparison coerces a two-element array to NaN, routing the image to the second output. The evaluator needs a scalar test or an explicit aggregation rule.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/image/evaluators.ts
- size: design
- cause: unchecked scalar cast of a multi-wire input
- confidence: sure

## A collapsed stage suppresses a visible controlled cluster pick
- where: packages/diagram/src/effect/editorMapping.ts:76 (editorScene)
- scenario: Supply both `selected` for a skip decision and `selectedCluster` for a visible cluster, then switch to rack with skip collapsing enabled. The decision is absent from the drawing, but `stageOf` still reports it as a scene node. The picks hook consequently passes the hidden stage ID to DiagramView and never falls back to the visible cluster.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/editorPicks.ts
- size: function
- cause: drawable membership inferred from all pipeline stages
- confidence: sure

## Files read

packages/diagram/src/effect/edit.ts
packages/diagram/src/effect/editorHandlers.ts
packages/diagram/src/effect/editorMapping.ts
packages/diagram/src/effect/editorPicks.ts
packages/diagram/src/effect/editorReorder.ts
packages/diagram/src/effect/glyphs.ts
packages/diagram/src/effect/image/evaluators.ts

<!-- done: 9 findings, files read: 7 -->
