## Redo restores a cleared fallback head label only on the drawn part
- where: packages/diagram/src/sequence/commit.ts:174 (foldSequenceText)
- scenario: Clear the text of a participant whose head displays its id because it has no label. Folding undoes the temporary blank text edit and makes no replacement entry. Redo then replays the blank text on the child alone, while the root still says to display the id. This no-op should leave no replayable child edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts, packages/text-tools/src/editor/useSceneTextEdit.ts
- size: design
- cause: undo used to discard a temporary write
- confidence: sure

## Rebuilding a sequence deletes scene nodes that depend on its parts
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Attach an ordinary scene annotation that depends on a sequence message, then change the message text or redraw for a theme change. Scene.removeMany cascades through dependents, so the annotation disappears even though the same message id is immediately added back. An annotation attached to a surviving message should survive its rebuild.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: deleting and recreating surviving child ids
- confidence: sure

## An unrelated edit unhides explicitly hidden sequence parts
- where: packages/diagram/src/sequence/commit.ts:93 (rebuild)
- scenario: Hide a sequence lifeline with Scene.setHidden and then edit a different participant's label. Rebuilding removes the hidden lifeline and adds a fresh visible node with the same id. The lifeline should keep its explicit hidden state while it still represents the same participant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebuilding discards child visibility
- confidence: sure

## A message end makes the destruction cross at its arrival unselectable
- where: packages/diagram/src/sequence/layer.ts:126 (regionsOf)
- scenario: Put a destroy mark before a message arriving at the destroyed lifeline while it has no activation. The cross is centered on the message endpoint. Its 12-by-12 grip lies entirely inside the 14-by-14 end region, and the end affordance always wins. Clicking any part of the cross picks the message end, so the destruction cannot be selected through its cross.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unconditional endpoint priority over a fully covered cross grip
- confidence: sure

## Sequence hit regions stay at the document position when a parent scrolls
- where: packages/diagram/src/sequence/layer.ts:116 (regionsOf)
- scenario: Place a sequence inside a scrolling scene container, then scroll its content. Chrome bounds follow the shown pose, but the region offset inverse-transforms the document-space origin through that shown frame. When the affordance maps the region back to world coordinates, the two shown-frame transforms cancel and the grip remains at the old location. The drag's own coordinate conversion also uses the unscrolled pose from collectSequences.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document poses used for pointer geometry
- confidence: sure

## Hidden parts continue to intercept pointer input
- where: packages/diagram/src/sequence/layer.ts:119 (regionsOf)
- scenario: Hide a sequence message via Scene.setHidden and press its former midpoint. The root is still visible, so the layer still creates an exclusive region for the hidden message from the root's geometry. The press can select or drag the hidden message instead of reaching what is visible at that position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: region visibility checked only at the parent
- confidence: sure

## Text folding can undo an unrelated scene edit
- where: packages/diagram/src/sequence/commit.ts:172 (foldSequenceText)
- scenario: Clear an id-only head and redo the temporary blank child edit, then move another node. Open and close the blank head without changing its text. The editor calls onEnd without writing, but folding sees the blank child differs from the root's id and undoes the unrelated move. The editor needs to report whether this session produced the write being folded.
- evidence: read
- severity: medium
- fix: packages/text-tools/src/editor/useSceneTextEdit.ts, packages/diagram/src/sequence/textEdit.ts, apps/chart/src/ChartWorkspace.tsx
- size: design
- cause: inferring a history write from text divergence
- confidence: sure

## A rebuild attempts to remove locked dependents that the lock preflight misses
- where: packages/diagram/src/sequence/layer.ts:59 (sequenceLocked)
- scenario: Lock an annotation whose scene dependency is a message in an otherwise unlocked sequence. The sequence still offers editing affordances and accepts a commit because the lock probe checks only the root and direct children. The rebuild follows the removal closure including the locked annotation, and Scene.removeMany throws. A surviving message should retain its dependents, and any actual removal blocked by a lock should be caught before accepting the edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/commit.ts
- size: design
- cause: lock probe and removal use different node sets
- confidence: sure

## Message spacing can put a label across an active lifeline
- where: packages/diagram/src/sequence/columns.ts:65 (needsOf)
- scenario: Open eight nested activations on A and send a long labeled message from A to its right-hand neighbor B. Once the label determines the gap, the centers are its measured width plus 40 units apart. The sender endpoint moves 40 units right to meet the innermost bar, leaving exactly the label width between the endpoints and zero text padding. With nine activations the line span is narrower than the label, so the centered text extends across the sender's activation. Sizing needs to account for endpoint offsets at the message row.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rows.ts
- size: design
- cause: fixed allowance for activation depth
- confidence: sure

## Nested frames can consume the entire left diagram margin
- where: packages/diagram/src/sequence/layout.ts:98 (sequenceLayout)
- scenario: Put a message touching the leftmost participant inside two nested fragments with no participant boxes. The head starts at x=12. The inner frame reaches x=5 and the outer frame reaches x=-10. Normalizing only to zero places the outer frame flush with the root's left edge, with its stroke extending outside, while the right edge still gets the configured margin.
- evidence: read
- severity: low
- fix:
- size: function
- cause: negative extents normalized without restoring left padding
- confidence: sure

## A view can hit sequences on a scene layer it does not paint
- where: packages/diagram/src/sequence/layer.ts:113 (regionsOf)
- scenario: Open two views of the same scene and exclude a sequence's scene layer in one view. The sequence is still visible in the shared scene, so it remains in placedSequences. Region generation ignores the view's layerIsPainted gate and emits exclusive grips in the view that omits the sequence. Pressing its empty footprint can still claim the pointer there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing per-view layer visibility gate
- confidence: sure

## Changing a rotated sequence's size moves its drawn origin
- where: packages/diagram/src/sequence/commit.ts:96 (rebuild)
- scenario: Rotate a sequence 90 degrees and edit a message near its end so the message text widens the layout. The rebuild changes the root's dimensions and keeps its stored x and y. Since rotation is about the box center, increasing its width by 100 units shifts its drawn top-left and any unchanged local parts by (+50, -50) in a top-level scene. The existing drawn origin should remain anchored during content relayout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dimension change moves the rotation pivot without rebasing the origin
- confidence: sure

## Files read

packages/diagram/src/sequence/columns.ts
packages/diagram/src/sequence/commit.ts
packages/diagram/src/sequence/edit.ts
packages/diagram/src/sequence/fixture.ts
packages/diagram/src/sequence/index.ts
packages/diagram/src/sequence/layer.ts
packages/diagram/src/sequence/layout.ts
packages/diagram/src/sequence/metrics.ts

<!-- done: 12 findings, files read: 8 -->
