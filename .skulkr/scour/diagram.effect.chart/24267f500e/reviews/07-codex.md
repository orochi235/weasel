## Rack editor accepts a custom chain that its reorder actions cannot move
- where: packages/diagram/src/effect/EffectEditor.tsx:31 (EffectEditorLookProps)
- scenario: Reuse a typed `RackOptions` variable such as `{ showValues: true, chain: ['side', 'a'] }` in a rack editor whose data chain is `src → a → out` and whose `side` stage is off that chain. The shared `showValues` property makes the assignment to the editor's omitted-field type legal. The editor forwards the object, rack draws `side` in its reorder strip, and the reorder action rejects every move of `side` because it computes its chain from the wiring. The editable rack needs to draw the same order its actions edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: Omit does not remove properties at runtime
- confidence: sure

## Chart diagnostics miss ID collisions that stop rendering
- where: packages/diagram/src/effect/check.ts:69 (checkPipeline)
- scenario: Render a node graph with a labeled stage `a` and another stage whose ID equals one of its generated body IDs, such as `a/1`. Exact declared IDs are distinct, so the checker reports no collision, but `diagramScene` rejects the duplicate spec ID. An `EffectChart` diagnostics handler receives an empty list before the chart surfaces the build exception, leaving it without the collision it needs to report or repair.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/EffectChart.tsx, packages/diagram/src/fromData.ts
- size: design
- cause: validation checks declared IDs without checking generated spec IDs
- confidence: sure

## Reordering the data chain can turn a working control dependency into a feedback loop
- where: packages/diagram/src/effect/chainEdit.ts:127 (rewireChain)
- scenario: Start with data wires `src → a → b → out` and a control output on `a` feeding a separate control input on `b`. Drag `b` before `a` in rack or lanes. The new data chain is `src → b → a → out`, so it passes the main-chain check, but the retained control wire closes a cycle between `a` and `b`. The generic runner then skips both stages. The reorder should reject the move that creates the cycle.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/order.ts
- size: function
- cause: reorder validation checks data-chain order only
- confidence: sure

## EffectChart cannot open at a requested minimum above 100%
- where: packages/diagram/src/effect/EffectChart.tsx:140 (EffectChart)
- scenario: Set `minScale={1.5}` to keep stage text readable in a presentation. The chart passes the minimum through but leaves DiagramView's fit maximum at its default of 1. The shared zoom clamp applies that maximum last, so the chart opens at 100% instead of at least 150%.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: implicit fit maximum overrides the requested minimum
- confidence: sure

## An empty cluster without a stored box snaps back after a drag
- where: packages/diagram/src/effect/clusterEdit.ts:186 (moveCluster)
- scenario: Open a node-graph editor with an empty group `{ id: 'g', members: [] }` and no `clusterBoxes.g`. The diagram draws a default box for the empty container. Drag the box without resizing it. The editor dispatches the move, but `moveCluster` has neither a stage place nor a box entry to translate, so the next controlled render has no saved position for the moved box. The group should stay at the dropped position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/clusterHandlers.ts
- size: function
- cause: drag only translates existing persisted geometry
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 5 findings, files read: 5 -->
