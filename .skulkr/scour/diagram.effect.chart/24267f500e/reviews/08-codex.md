## Rebuilding an EffectChart silently clears or rolls back its picked stage
- where: packages/diagram/src/effect/EffectChart.tsx:136 (EffectChart)
- scenario: Click a stage in an uncontrolled chart and then change its title without changing its id. The new layout remounts DiagramView and loses the highlight without reporting a deselection. With a fixed selected prop, it instead reapplies that prop and rolls back the click. The documented local highlight should survive while the picked stage still exists and selected stays the same.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: selection lives inside the view keyed by layout
- confidence: sure

## EffectEditor loses the selection when switching looks
- where: packages/diagram/src/effect/EffectEditor.tsx:195 (EffectEditor)
- scenario: Pick multiple stages in a standalone editor, then switch from nodeGraph to lanes while keeping those stages visible. The keyed DiagramView starts with no selection when neither selection prop is provided, and can restore only one part when a selection prop is provided. The host can still hold the last reported picked list even though Delete and grouping now see different selections.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorPicks.ts
- size: function
- cause: look remount discards the canvas selection set
- confidence: sure

## Reordering can introduce a dependency cycle and stop working stages from running
- where: packages/diagram/src/effect/chainEdit.ts:127 (rewireChain)
- scenario: Start with image wires Source → Measure → Adjust and a separate control wire Measure.amount → Adjust.amount. Both processing stages have compatible image inputs and outputs. Drag Adjust before Measure in the rack. The new image chain Source → Adjust → Measure matches the requested order and passes validation, but the retained control wire now closes a cycle. The runner skips both processors. The editor should reject a reorder that introduces the cycle.
- evidence: read
- severity: high
- fix: 
- size: function
- cause: reorder validates only the data chain, while evaluation depends on data and control wires
- confidence: sure

## Pipeline diagnostics miss collisions with generated cluster label ids
- where: packages/diagram/src/effect/check.ts:69 (checkPipeline)
- scenario: Draw a labeled cluster with id "grade" holding a stage, alongside a stage with id "grade/label". All declared ids are distinct and checkPipeline reports no problems. nodeGraph generates a label with id "grade/label" and diagramScene throws. A caller using onProblems to recover receives no diagnostic for the collision.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts, packages/diagram/src/dataClusters.ts
- size: design
- cause: validation checks declared ids without accounting for generated child ids
- confidence: sure

## A pipeline dependency cycle passes diagnostics even though its stages cannot run
- where: packages/diagram/src/effect/check.ts:187 (checkPipeline)
- scenario: Connect two processing stages to each other with compatible ports and distinct wire ids. checkPipeline reports no problems because each wire is valid in isolation and only cluster membership cycles are checked. runOrder reports both stages as cyclic and the runner skips them. The pipeline diagnostic should identify the unusable cycle, including one closed by a control wire.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/order.ts
- size: function
- cause: pipeline-wide cycle validation covers membership only
- confidence: sure

## Moving a cluster leaves its dragged labels' reset points behind
- where: packages/diagram/src/effect/clusterEdit.ts:195 (moveCluster)
- scenario: Store an authored world-coordinate near point for a wire whose endpoints are inside one cluster. Drag the label to a new position, move the cluster to the right by more than the wire's length, then use Reset label. Dragging stored the original point in draggedFrom, which moveCluster leaves at its old world coordinate. Reset now projects that point onto the start of the moved wire instead of restoring the original position relative to the wire.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: only the active label placement is translated
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 6 findings, files read: 5 -->
