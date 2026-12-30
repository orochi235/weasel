## A lane reorder can move the wrong lane after the document changes mid-drag
- where: packages/diagram/src/effect/editorReorder.ts:111 (laneMove)
- scenario: Start dragging the middle number lane in image, number, mask, then accept a document update that removes the image lane before releasing past the end. The drag still carries source index 1 from the press, but commit applies it to the current number, mask list, moving mask instead of number. Resolve the dragged lane and gap by identity or cancel the stale drag.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorReorder.ts
- size: function
- cause: press-time indices applied to release-time order
- confidence: sure

## Reconnecting a rack wire to an alias of its existing output erases its manual routes
- where: packages/diagram/src/effect/editorHandlers.ts:104 (editHandlers.onReconnect)
- scenario: Give a rack wire with a side tap a manual route. Drag its source handle from the tap onto the same stage's main output. The scene port IDs differ, so reconnect submits the drop. The handler reduces both IDs to the same pipeline endpoint and still calls reconnectWire, which strips the wire's routes in every look and emits a Reconnect edit even though its endpoints did not change.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts, packages/diagram/src/effect/edit.ts
- size: line
- cause: no equality check after resolving port aliases
- confidence: sure

## A collapsed rack through edge accepts reconnect drops that cannot commit
- where: packages/diagram/src/effect/editorHandlers.ts:90 (editHandlers.canConnect)
- scenario: In a rack with a collapsed skip decision, drag the through edge's source handle onto another compatible output. The through edge retains real ports, and the occupancy check can accept its synthetic displayed connection, such as when the fixed input takes many. Reconnect then silently returns because the synthetic edge has no single document wire. The target should be refused up front.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: line
- cause: missing wire mapping treated as a new connection during reconnect validation
- confidence: sure

## A fork's coincident port anchors make some branches unreachable with the pointer
- where: packages/diagram/src/effect/glyphs.ts:164 (onDot)
- scenario: Draw an image decision with the fork glyph and two image outputs, then try to connect both exits to separate image sinks. Both outputs have the same right-edge anchor. When dragging from an unoccupied sink input onto the fork, both exits pass the same compatibility and distance checks, and connectTargets picks the later one on the tie. The same exit wins for the second sink, leaving the first exit unreachable by that interaction.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/glyphs.ts
- size: function
- cause: every output shares one target anchor
- confidence: sure

## Step glyph cut labels overlap at ordinary thresholds
- where: packages/diagram/src/effect/glyphs.ts:51 (stepAlong)
- scenario: Draw a horizontal step decision with three outputs and cuts at 1000 and 2000. The 56 px fixed width places the two 10 px labels about 15 px apart, so ordinary UI fonts draw the numbers over each other. The symbol needs sufficient width or label placement to make both cuts legible.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/glyphs.ts
- size: function
- cause: fixed stair width ignores cut label extents
- confidence: sure

## The editor rejects a documented decision-branch rejoin
- where: packages/diagram/src/effect/edit.ts:164 (inputFed)
- scenario: Wire a decision's yes output to a sink's ordinary image input, then wire its no output to the same input. The second distinct feed is refused in every editor look because the input lacks many. The README and checkPipeline explicitly allow distinct feeds to rejoin this way, and the runner can consume the reached branch.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/edit.ts, packages/diagram/src/effect/chainEdit.ts, packages/diagram/src/effect/editorHandlers.ts
- size: function
- cause: exclusive occupancy check disagrees with branch rejoin semantics
- confidence: sure

## An image decision reports a successful branch with its image input disconnected
- where: packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)
- scenario: Connect the supplied Oscillator to the supplied Decision's test port and leave its image input disconnected. The runner evaluates the Decision because the test value reaches it. It records a taken branch with no output and no error, even though the image palette's documented missing-input behavior is an error naming the missing input.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/image/evaluators.ts
- size: function
- cause: missing payload handled as a successful empty output
- confidence: sure

## A selected id-less wire loses its selection after its first edit
- where: packages/diagram/src/effect/editorPicks.ts:35 (useEditorPicks)
- scenario: With selected={null}, pick an id-less wire in an imported pipeline and drag one of its route handles. The pick stores the scene ID such as ~wire:0. The edit commits ensureWireIds and the host accepts the new document, so the same wire now draws as w1. The lookup of ~wire:0 fails and the editor drops the pick and its handles even though the edited wire still exists.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorPicks.ts, packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: wire selection keyed by a provisional scene ID
- confidence: sure

## Files read

packages/diagram/src/effect/edit.ts
packages/diagram/src/effect/editorHandlers.ts
packages/diagram/src/effect/editorMapping.ts
packages/diagram/src/effect/editorPicks.ts
packages/diagram/src/effect/editorReorder.ts
packages/diagram/src/effect/glyphs.ts
packages/diagram/src/effect/image/evaluators.ts

<!-- done: 8 findings, files read: 7 -->
