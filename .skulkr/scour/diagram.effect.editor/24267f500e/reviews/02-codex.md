## A wire pick can move to another wire when generated edge IDs change
- where: packages/diagram/src/effect/editorPicks.ts:34 (useEditorPicks)
- scenario: In a controlled editor, pick the second of three id-less wires, then delete the first through an external doc edit. The old scene ID `~wire:1` now names the original third wire, which lights up and becomes the target of Delete. Selection should follow the picked wire or clear when its identity cannot be preserved.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: selection stored by positional scene ID
- confidence: sure

## A lane reorder can move a different lane after a document update during the drag
- where: packages/diagram/src/effect/editorReorder.ts:111 (laneMove)
- scenario: Begin dragging the first lane A past B and C, then receive a controlled document update that swaps A and B before release. Diagram reorder reports the original index 0 and ID A, but the editor applies index 0 to the latest list and moves B. The drag should either keep acting on A or cancel when its original slots are stale.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: drag indices applied to a different sequence
- confidence: sure

## Step cut labels overlap at ordinary numeric values
- where: packages/diagram/src/effect/glyphs.ts:51 (stepAlong)
- scenario: Draw a horizontal three-band step with cuts 1000 and 2000. Its fixed 56-unit width leaves about 15 units between the centered labels, less than the width of either four-digit label at 10px. The values overlap and become hard to distinguish. The symbol should spread the cuts or place the labels with enough clearance.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: fixed cut spacing independent of label widths
- confidence: sure

## A collapsed rack edge advertises a reconnect that the editor discards
- where: packages/diagram/src/effect/editorHandlers.ts:90 (editHandlers.canConnect)
- scenario: In rack, collapse a decision into its through edge from an image source to a filter. Drag that edge's destination onto an unconnected image input on another stage. The displayed source and new destination pass `wireFor`, so the drop is offered, but `onReconnect` discards it because the through edge has no single underlying wire. The editor should refuse the target during the drag.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: line
- cause: reconnect eligibility accepts unmapped edges
- confidence: sure

## A rack chain override can disable or contradict editor reordering
- where: packages/diagram/src/effect/editorMapping.ts:83 (drawLook)
- scenario: Reuse a typed `RackOptions` object with `direction` and an explicit `chain` for a chart and an editor. The object is assignable to the editor's `Omit<RackOptions, 'chain'>` and is forwarded intact. Rack draws the supplied chain while stage reordering calculates and rewires the pipeline's main chain. A drop can be refused despite moving to a different visible slot, and a successful rewire still displays the old override order. Editor drawing and reordering should use the same chain.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: type-only omission of a runtime option
- confidence: sure

## An image Decision reports a branch even when it has no image to send
- where: packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)
- scenario: Build the shipped Decision, connect an Oscillator to `test`, and leave `in` disconnected while wiring the graph. The runner evaluates it because a control value arrives. The evaluator returns `taken` with empty outputs and no error, even though the image cannot reach either branch. The documented missing-input behavior is to fail and name `in`.
- evidence: read
- severity: medium
- fix: none outside the cited file
- size: function
- cause: missing validation of the payload input
- confidence: sure

## A comparator draws an explicit split input as a signal
- where: packages/diagram/src/effect/glyphs.ts:98 (comparator)
- scenario: Draw a two-band decision with image input `in`, numeric input `level`, and `split: { input: 'level', at: [0.5] }`, leaving the pipeline's type metadata unset. The comparator draws both inlets on its flat signal side. Step and crossover pass the explicit split input to the shared placement helper and put `level` on the steering side. The comparator should honor the same split declaration.
- evidence: read
- severity: low
- fix: none outside the cited file
- size: line
- cause: explicit steering input omitted from placement
- confidence: sure

## Lanes places automatic labels before it knows where manual labels sit
- where: packages/diagram/src/effect/editorMapping.ts:68 (editorScene)
- scenario: In lanes with two labeled wires and no custom wire routes, drag one label onto the other label's current spot. Lanes first finds unobstructed positions as if both labels were automatic, then the editor applies the saved position to the dragged label. The other label stays underneath it. The lane label placer already reserves manual label boxes when it sees them, but this path supplies them only after placement.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts
- size: function
- cause: manual label overrides applied after automatic placement
- confidence: sure

## Reconnecting to the same logical port wipes saved routes
- where: packages/diagram/src/effect/edit.ts:103 (reconnectWire)
- scenario: Reconnect the source end of a rack wire from its side tap to the ordinary port for the same output. DiagramView compares the distinct displayed port IDs, so it reports a reconnect. The editor resolves both to the same model port, but `reconnectWire` still treats the wire as changed and discards its routes in every look. Its logical ends stayed put, so its saved routes should survive.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: function
- cause: route invalidation without checking for an endpoint change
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
