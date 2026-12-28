## A chart keeps stale layout and diagnostics after an in-place pipeline edit
- where: packages/diagram/src/effect/EffectChart.tsx:81 (useSameContent)
- scenario: A host changes a stage title or appends a wire to a mutable pipeline, then rerenders the chart with the same pipeline object. The identity shortcut skips JSON comparison, and the layout and diagnostic memos retain their old results. The documented content comparison should see the edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: identity shortcut bypasses the content snapshot
- confidence: sure

## Rebuilding the chart clears an unchanged local selection
- where: packages/diagram/src/effect/EffectChart.tsx:136 (EffectChart)
- scenario: Mount with `selected={null}`, click stage A, then add another stage while keeping A and leaving the selection prop unchanged. The layout changes the view key, and the new view initializes its selection to null. A's highlight should survive under the documented selection behavior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout and selection share the same remount boundary
- confidence: sure

## The pipeline checker silently accepts a wire ID that the looks discard
- where: packages/diagram/src/effect/check.ts:101 (checkPipeline)
- scenario: Give a valid wire the explicit ID `edge:input` and mount the chart with an `onProblems` callback. The callback receives an empty list even though `drawableWires` discards the ID and the edge appears under a generated ID. The checker should report the reserved prefix alongside the other reserved-ID diagnostics.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checker and drawing reserve different prefixes
- confidence: sure

## Pipeline diagnostics miss collisions with generated cluster titles
- where: packages/diagram/src/effect/check.ts:144 (checkPipeline)
- scenario: Open a node-graph editor with a cluster named `mix` and a stage named `mix/title`. The checker accepts both IDs, but the editor creates a container for `mix` and the scene builder emits its generated `mix/title` mark and throws for the duplicate. The checker should surface the collision so the document can be diagnosed before drawing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: diagnostics check declared IDs without generated children
- confidence: sure

## Moving a stage past its control consumer can create an unrunnable cycle
- where: packages/diagram/src/effect/chainEdit.ts:127 (rewireChain)
- scenario: Start with a data chain Source → A → B → Sink and a separate control wire from A to B. Move A into the gap between B and Sink in the rack editor. The data chain becomes Source → B → A → Sink, so the move passes its order check, but the retained A → B control wire closes a cycle and the runner skips both stages. The editor should reject this drop while preserving the control dependency.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder validation ignores control dependencies
- confidence: sure

## The checker reports no problem for cycles that stop the runner
- where: packages/diagram/src/effect/check.ts:184 (checkPipeline)
- scenario: Wire two stages with matching inputs and outputs to each other. Each wire passes the endpoint and type checks, and there are no cluster loops, so `onProblems` receives an empty list. The runner excludes both stages from evaluation. Pipeline diagnostics should identify the cycle that prevents evaluation.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/order.ts
- size: design
- cause: validation checks cluster cycles alone
- confidence: sure

## The rack editor offers wire edits on collapsed skip arcs that it cannot save
- where: packages/diagram/src/effect/EffectEditor.tsx:209 (EffectEditor)
- scenario: Open the rack editor with its default skip collapsing and click a skip arc. The editor enables edge picking and route and label editing for the arc. Drag a waypoint or its label: the edit handlers resolve the synthetic edge to no wire and discard the change, so the edit does not persist. The arc should be excluded from wire editing unless there is a defined document edit for it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/DiagramView.tsx, packages/diagram/src/diagramEditing.ts
- size: design
- cause: view-wide edge editing includes synthetic edges
- confidence: sure

## Files read

packages/diagram/src/effect/EffectChart.tsx
packages/diagram/src/effect/EffectEditor.tsx
packages/diagram/src/effect/chainEdit.ts
packages/diagram/src/effect/check.ts
packages/diagram/src/effect/clusterEdit.ts

<!-- done: 7 findings, files read: 5 -->
