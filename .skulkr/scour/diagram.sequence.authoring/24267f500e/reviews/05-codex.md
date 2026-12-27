## Reconnecting a message to itself previews a collapsed line
- where: packages/diagram/src/sequence/actions.ts:121 (endPreview)
- scenario: Drag the destination of an ordinary A → B message back to A. At A's center the preview builds a zero-width straight line. Release commits an A → A loop. The preview should show the loop when the destination resolves to A.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts
- size: function
- cause: Preview derives the path from raw pointer x and only preserves existing loops.
- confidence: sure

## Returning a dragged message to its starting point can move it across an activation
- where: packages/diagram/src/sequence/actions.ts:94 (proposed)
- scenario: Start with a plain A → B message followed by two trailing activate marks. Grab the middle of the message line, move away, then release at the press point. The three slots around the marks are centered on the line y. The middle slot is after the first mark, so the message moves below it even though its preview returns to the original pose. This can change which activation bar its endpoint connects to.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts
- size: function
- cause: Drop picks a slot from absolute pointer y even at zero displacement.
- confidence: sure

## An existing part's scene ID can collide with a freshly authored message
- where: packages/diagram/src/sequence/author.ts:24 (freshSeqId)
- scenario: Load a sequence with a message whose explicit ID is `m1/cross`. Its specs are valid. Draw the first Lost message using the Message tool. The new ID is `m1`, but its cross and the existing message both get the scene ID `<root>/msg:m1/cross`. The default commit throws while building specs. A fresh ID for authoring must account for scene part IDs as well as raw data IDs.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/author.ts, packages/diagram/src/sequence/authorSteps.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: Generated scene IDs concatenate unescaped model IDs and part suffixes.
- confidence: sure

## Adding a box treats missing members of another box as columns
- where: packages/diagram/src/sequence/author.ts:121 (outsideBoxes)
- scenario: A loaded sequence has columns A, B, C and an existing box with members B and a missing participant. Layout draws that box around B alone. Calling `addBox` for a new box containing A moves A after B: after removing A temporarily, `outsideBoxes` computes the old box's endpoints as -1 and 0 and treats index 0 as inside the box. The new box should stay at A's original position.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/author.ts
- size: function
- cause: Missing member IDs are included in the span as index -1.
- confidence: sure

## A drag anchored before a reused mark inserts at the wrong occurrence
- where: packages/diagram/src/sequence/authorDrags.ts:47 (slotAnchor)
- scenario: Build a sequence by calling `insertStep` twice with the same activate mark object in a row. Start the Message tool at the slot between those two marks. Even with no concurrent edits, the drag resolves the slot via `indexOf` and inserts before both marks instead. The same mark object is valid at both places because marks have no IDs.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: Slot anchoring keeps object identity and drops the selected occurrence.
- confidence: sure

## Fragment drag previews a frame over unrelated lifelines
- where: packages/diagram/src/sequence/authorDrags.ts:182 (createWrapFragmentAction)
- scenario: In a sequence with five lifelines, wrap a single short message between the first two. The outline spans all five lifelines, while the committed fragment spans the heads of just the first two. The preview should show the frame that the wrap will add.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: Preview uses full-sequence column extrema instead of the proposed fragment's layout.
- confidence: sure

## Mark-only sequences leave interior insertion slots with a three-unit hit band
- where: packages/diagram/src/sequence/authorPlace.ts:80 (slotNear)
- scenario: Add two activate marks to a sequence with no messages or notes. The three slots form a single cluster. At 25% zoom the band for placing a message or note between the marks is under one screen pixel because the no-neighbor path uses raw nearest distance. The cluster should share the available row reach as it does when a message or note is present.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/authorPlace.ts
- size: function
- cause: A cluster without adjacent slots bypasses band allocation.
- confidence: sure

## Custom arrows can request a second cross that rendering silently drops
- where: packages/diagram/src/sequence/authorSteps.ts:14 (SeqArrow)
- scenario: Call `insertMessage` with `arrow: { line: 'solid', head: 'cross', both: true }`. The helper accepts and stores the option, but the specs emit only the destination cross. The authoring API should represent only supported combinations or render the requested cross at both ends.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/authorSteps.ts, packages/diagram/src/sequence/types.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: The arrow type accepts the both-ends flag for heads that have no start marker.
- confidence: sure

## Dragging a fragment leaves its enclosed activation bar behind in the preview
- where: packages/diagram/src/sequence/actions.ts:49 (carries)
- scenario: Put an activate mark, messages, and a matching deactivate mark in one fragment section. Drag the fragment by its tab. The frame and messages move in the preview, while the activation bar opened and closed inside the fragment remains in its original position. Both marks move with the fragment on commit, so their bar should move in the preview too.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts
- size: function
- cause: Step drags match part IDs and text targets but ignore an activation bar's mark references.
- confidence: sure

## An active drag can edit a replacement sequence that reuses the root ID
- where: packages/diagram/src/sequence/actions.ts:153 (createSequenceDragAction), packages/diagram/src/sequence/authorDrags.ts:75 (authorDrag)
- scenario: Start dragging a message endpoint on root `seq`. While the pointer is held, replace that root with a different sequence using the same root and message IDs, for example by replacing specs or loading saved scene state. Then release over another column. The handle re-reads by string ID and reconnects the replacement message. Authoring drags can similarly add a row to a replacement that has the original slot anchor IDs. Both should treat replacement of the pressed root as loss of their target.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/actions.ts, packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: Live target lookup checks the root's ID without checking its scene incarnation.
- confidence: sure

## Files read

packages/diagram/src/sequence/actions.ts
packages/diagram/src/sequence/author.ts
packages/diagram/src/sequence/authorActions.ts
packages/diagram/src/sequence/authorDrags.ts
packages/diagram/src/sequence/authorParams.ts
packages/diagram/src/sequence/authorPlace.ts
packages/diagram/src/sequence/authorSteps.ts

<!-- done: 10 findings, files read: 7 -->
