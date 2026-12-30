## Rack through edges offer reconnections that the editor discards
- where: packages/diagram/src/effect/editorHandlers.ts:87 (editHandlers)
- scenario: In the default rack, a collapsed skip decision leaves a through edge from the upstream stage's real output to the through destination's real input. Drag that edge's destination to a free compatible input. The connection policy accepts the target and the drag snaps, but onReconnect drops the report because the synthetic edge has no wire mapping. The editor should refuse this edit if it cannot commit it.
- evidence: read
- severity: medium
- size: line
- cause: reconnect validation accepts an unmapped moving edge
- confidence: sure

## Adjacent step thresholds overlap in the horizontal glyph
- where: packages/diagram/src/effect/glyphs.ts:48 (stepAlong)
- scenario: Draw a three-band step with cuts 1000 and 2000, ordinary crossover frequencies. The two labels are centered only about 15 pixels apart in a 56-unit glyph, so ordinary four-digit labels at size 10 overlap. The glyph should leave enough horizontal space to read both thresholds.
- evidence: read
- severity: medium
- size: function
- cause: constant glyph width with label spacing proportional to inverse band count
- confidence: sure

## The editor prevents decision branches from rejoining a single input
- where: packages/diagram/src/effect/edit.ts:163 (inputFed)
- scenario: Connect a decision's Yes exit to an Out stage, then connect its No exit to the same Out input. The editor refuses the second wire because the first occupies the input. checkPipeline permits this topology, and the runner takes the first reached value, so the mutually exclusive branches should be able to share the destination without declaring an array-valued input.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: design
- cause: single-value input cardinality is treated as single incoming wire cardinality
- confidence: sure

## Reorders can apply a press-time index to a changed sequence
- where: packages/diagram/src/effect/editorReorder.ts:111 (laneMove)
- scenario: Start dragging the second lane toward the first. Before releasing, the host adds a new first lane by updating the document and lane order. The gesture retains its original from index, but laneMove applies it to the new order and moves the original first lane. Stage reorders likewise read the old drop index against the new sequence in stageMove. The edit should follow the grabbed item and the intended gap, or cancel when the slots change.
- evidence: read
- severity: medium
- size: function
- cause: press-time indices applied to a release-time sequence
- confidence: sure

## Picked id-less wires can transfer the highlight to another wire
- where: packages/diagram/src/effect/editorPicks.ts:41 (useEditorPicks)
- scenario: With selected set to null, pick the second of three id-less wires. Have the host replace doc with a reloaded version of the pipeline that omits the first wire and leaves the other wires id-less. The old drawing ID ~wire:1 now names the former third wire. The pick remains active and a subsequent Delete can remove that unrelated wire. The original wire should remain picked or the pick should clear.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: selection uses a positional scene ID across document revisions
- confidence: sure

## The editor reports a wire mapping for edges hidden by rack collapse
- where: packages/diagram/src/effect/editorMapping.ts:78 (editorScene)
- scenario: Pick an ordinary wire into a collapsible skip decision in the node graph while selected is null, then switch to rack. The mapping still returns that wire for its old edge ID, even though rack replaced that edge with synthetic edges. The controlled pick is therefore fed a nonexistent scene ID and can reappear when switching looks again. The mapping should only resolve edges the current look actually draws.
- evidence: read
- severity: low
- size: function
- cause: mapping constructed from all drawable pipeline wires before look-specific filtering
- confidence: sure

## Reconnecting a rack tap to its original output erases the authored route
- where: packages/diagram/src/effect/editorHandlers.ts:104 (editHandlers)
- scenario: In rack, select a long wire drawn from a generated side tap and drag its source end back to the same stage's main output. The scene sees two port IDs so it emits a reconnect, but untapped maps both IDs to the same pipeline endpoint. The editor still commits and reconnectWire removes that wire's hand-authored routes for every look. The unchanged logical endpoint should preserve those routes.
- evidence: read
- severity: medium
- size: line
- cause: no equality check after decoding the tap alias
- confidence: sure

## A fork's same-type outputs cannot be targeted separately in the editor
- where: packages/diagram/src/effect/glyphs.ts:171 (fork)
- scenario: Choose the fork symbol for a Yes/No image decision and start a connection at a free downstream image input. Both decision outputs occupy exactly the same point, so target resolution breaks the tie by iteration order every time. The editor needs a way to target either output when authoring a wire.
- evidence: read
- severity: medium
- size: design
- cause: coincident anchors for independently editable ports
- confidence: sure

## Image decision routing can emit an array on a scalar output
- where: packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)
- scenario: Use the image decision evaluator with its image input marked many and wire in two image sources. The runner supplies an array of bitmaps for that input. The decision returns the whole array under the selected image output, where the next blur or composite expects one ImageBitmap. The evaluator should reject that input configuration or implement a defined reduction to a single image.
- evidence: read
- severity: low
- size: function
- cause: the evaluator forwards the runner's aggregated input as a scalar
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
