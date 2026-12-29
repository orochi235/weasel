## A participant box can cover a column belonging to a different box
- where: packages/diagram/src/sequence/layout.ts:78 (sequenceLayout)
- scenario: Load a JSON sequence with participants A, B, C in that order, one labeled box listing A and C, and a second labeled box listing B. JSON preserves the memberships and participant order. The first box spans from A through C and completely encloses the second box, with both labels centered at the same position when the heads are equally wide. The two box labels should remain readable and the groups should be distinguishable.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/columns.ts
- size: design
- cause: participant order and box membership can disagree
- confidence: sure

## A legacy destruction cross with an escaped participant ID cannot be selected
- where: packages/diagram/src/sequence/layer.ts:149 (rootRegions)
- scenario: Open an older saved scene where participant "api/v2" was destroyed. The saved root's geometry calls its grip "destroy:api/v2". The legacy-child fallback in partNodesOf indexes that same cross under "destroy:api%2Fv2". The cross draws, but the visibility lookup for the saved grip misses, so clicking the cross cannot select its destruction mark until a rebuild.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/parts.ts
- size: function
- cause: saved grip IDs and recovered part IDs use different escaping
- confidence: sure

## An overlapping sequence can steal a press from a part painted above it
- where: packages/diagram/src/sequence/layer.ts:176 (drawnRoots)
- scenario: Put two sequences on the same layer with overlapping heads, and raise the back sequence's head to a higher layer using scene.setLayer. The raised head paints on top. The affordance ranks the roots by their own layer and tree order, then stops at the front root's matching head. The press should go to the raised head.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit order ranks roots instead of the parts that paint
- confidence: sure

## A surviving activation bar loses its child nodes when its ordinal changes
- where: packages/diagram/src/sequence/rebuild.ts:111 (rebuildParts)
- scenario: Draw separate activation bars for A and B in that order and parent an annotation under B's bar using scene.add with parent "seq/act:1". Remove A's activation. B's bar survives as "seq/act:0", but the removal of the obsolete "seq/act:1" cascades through the annotation. The annotation should follow the surviving bar. If the annotation is locked, the late removal can instead fail because the preflight checked only the parts classified as gone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: part migration retargets dependencies but leaves parent references on the old ID
- confidence: sure

## A copied lost message can have its cross mistaken for its line
- where: packages/diagram/src/sequence/parts.ts:49 (partNodesOf)
- scenario: Create a lost message, reorder its cross ahead of its line with scene.reorder, then duplicate the sequence using copyOps. The copied line and cross have identical part traits and minted IDs. Recovery pairs the canonical line key with the first copied child, which is now the cross. Hiding the cross suppresses the copied message's line and endpoint hit regions even while the line is visible. Copying should preserve each part's identity through sibling reordering.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: ambiguous part traits are resolved by mutable sibling order
- confidence: sure

## Closing an unchanged empty head label can undo an unrelated edit
- where: packages/diagram/src/sequence/commit.ts:128 (foldSequenceText)
- scenario: Load a JSON participant with an explicit empty string as its label, make an unrelated undoable scene edit, then open and cancel the participant's text editor. The editor calls onEnd without writing. setSequenceText still produces new data because it compares the stored empty string with the participant ID fallback. foldSequenceText bypasses its unchanged check, undoes the unrelated edit, and drops its redo entry. Canceling should leave both the label and history untouched.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/textEdit.ts, packages/diagram/src/sequence/edit.ts
- size: function
- cause: text folding assumes a fresh history entry when normalization changes the data
- confidence: sure

## A locked annotation beside a message can make row reordering throw
- where: packages/diagram/src/sequence/rebuild.ts:129 (rebuildParts)
- scenario: Place a locked non-sequence annotation between the child nodes for messages A and B, immediately after A. Move A's step below B. The computed target order is B, A, annotation, which the rebuild can achieve by moving B, so this direction succeeds. Now move A back above B. The rebuild first moves A to the front, then calls scene.reorder on the locked annotation to restore its position after A. The scene rejects that call. The same target order can be achieved by moving the unlocked B node around the annotation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: left-to-right reconciliation directly moves locked children
- confidence: sure

## Moving a fragment can silently replace the creation that draws a participant's head
- where: packages/diagram/src/sequence/edit.ts:122 (keepingCreates)
- scenario: Load a sequence with a fragment containing a create for A, followed by another create for A at the top level and then a message to A. Move the fragment between the second create and the message. The fragment's create stops drawing the head and the formerly idle create takes over, but the edit passes because the idle-create count remains one. The documented guard should refuse an edit that makes a previously effective create stop drawing the head.
- evidence: read
- severity: low
- fix:
- size: function
- cause: counts track idle creations by participant instead of tracking which creation went idle
- confidence: sure

## A newly created head can cover nested activations on its left
- where: packages/diagram/src/sequence/columns.ts:114 (needsOf)
- scenario: Draw neighboring short-label participants A and B. Open 16 nested activations on A, then create B before closing them. The default heads are 80 units wide and their centers are 112 units apart. B's head extends left to 72 units from A's center, while the innermost bar extends right to 80. The bar spacing constraint asks for only 95 units between centers, so it does not prevent B's head from covering the nested bars at its creation row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the bar clearance constraint reserves the next lifeline's width but ignores its created head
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
packages/diagram/src/sequence/partId.ts
packages/diagram/src/sequence/parts.ts
packages/diagram/src/sequence/rebuild.ts

<!-- done: 9 findings, files read: 11 -->
