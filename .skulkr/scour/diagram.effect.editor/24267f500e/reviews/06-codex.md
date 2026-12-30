## A rack through edge accepts a reconnect preview that cannot commit
- where: packages/diagram/src/effect/editorHandlers.ts:87 (canConnect)
- scenario: In the default rack look, collapse a skip decision and drag the resulting through edge's destination to a free compatible input. The through edge has real stage and port endpoints, so the preview approves the drop. Its synthetic edge ID has no pipeline wire mapping, so onReconnect discards the drop without an edit. The preview should refuse that edge's reconnect.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing moving-edge mapping check
- confidence: sure

## Applying a route to an id-less wire changes the selected edge ID
- where: packages/diagram/src/effect/editorPicks.ts:41 (useEditorPicks)
- scenario: Give EffectEditor a controlled selected={null}, pick an id-less wire and edit its route or label. The edit emits a doc with the wire ID minted by ensureWireIds. On rerender the edge has that permanent ID and the stored synthetic scene ID no longer maps, clearing the pick even though the same wire remains. This interrupts subsequent route or label edits on the selected wire.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorMapping.ts
- size: function
- cause: wire pick stored by transient scene ID
- confidence: sure

## Lane reorder can move a different lane after a document update during the drag
- where: packages/diagram/src/effect/editorReorder.ts:111 (laneMove)
- scenario: Start dragging the first of three lanes A, B, C toward the end. Before release, the host supplies an updated doc or options ordering them B, A, C. The action's captured move still names A and index 0, but laneMove applies index 0 to the new order and moves B to the end. The drop should move the lane the user grabbed or be canceled when the order changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press-time indices applied to live lane order
- confidence: sure

## Stage reorder can commit to a different gap after a document update during the drag
- where: packages/diagram/src/effect/editorReorder.ts:78 (stageMove)
- scenario: Start dragging A in a rack with four interchangeable processing stages A, B, C, D toward the gap just before D. If the host inserts another stage before C during the drag, the action still sends the press-time gap index. stageMove resolves it to C in the new order, and the editor can rewire A before C even though the indicated gap was before D.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press-time gap index applied to live stage order
- confidence: sure

## A fixed-width step glyph overlaps ordinary cut labels
- where: packages/diagram/src/effect/glyphs.ts:51 (stepAlong)
- scenario: Draw a horizontal step for a four-band decision with cut values 1000, 2000, 3000. On the fixed 56-pixel box the text centers are 11.2 pixels apart, while four digits at the specified 10-pixel size occupy about 24 pixels. The threshold values draw on top of each other instead of staying legible at their corresponding risers.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed run length without accounting for text width
- confidence: sure

## A fork's coincident exit ports prevent choosing which branch to wire
- where: packages/diagram/src/effect/glyphs.ts:171 (fork)
- scenario: In an EffectEditor using the fork glyph, drag from a compatible free input to connect a decision's yes and no exits. Both image exits resolve to the exact same anchor. The drop target loop replaces the earlier candidate on a distance tie, so it lands on the same exit anywhere in range while both are eligible. The dot can remain the common visual origin, but the editor needs a way to address each branch.
- evidence: read
- severity: medium
- fix: packages/diagram/src/connectTargets.ts
- size: design
- cause: indistinguishable interaction targets for different exits
- confidence: sure

## An image decision reports a taken branch with its image input disconnected
- where: packages/diagram/src/effect/image/evaluators.ts:79 (imageEvaluators.decision)
- scenario: Wire the oscillator to the standard image Decision's test input and leave its image input disconnected. The runner reaches the decision because the test has a value. The evaluator returns a taken exit with no output and no error, so the run can mark an exit as taken without any image passing through. The image evaluator contract says a stage missing a required input fails and names that input.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: optional pass-through lookup for required image payload
- confidence: sure

## Files read

packages/diagram/src/effect/edit.ts
packages/diagram/src/effect/editorHandlers.ts
packages/diagram/src/effect/editorMapping.ts
packages/diagram/src/effect/editorPicks.ts
packages/diagram/src/effect/editorReorder.ts
packages/diagram/src/effect/glyphs.ts
packages/diagram/src/effect/image/evaluators.ts

<!-- done: 7 findings, files read: 7 -->
