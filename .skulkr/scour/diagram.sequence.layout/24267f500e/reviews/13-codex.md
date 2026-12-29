## Reordering a fragment can make a previously effective create idle
- where: packages/diagram/src/sequence/edit.ts:122 (keepingCreates)
- scenario: Import two creates for B, one inside a movable region and the other immediately after it, with B's first message below both. Drag the region below the second create. The move is accepted and the create that drew B's head stops drawing it. The guard promises to preserve creates that drew a head even when the source already contains idle creates.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/columns.ts
- size: function
- cause: compares idle counts without tracking which create draws the head
- confidence: sure

## A legacy destruction cross loses its selection region for participant IDs containing a slash or percent
- where: packages/diagram/src/sequence/layer.ts:149 (rootRegions)
- scenario: Load a sequence saved before ID escaping with a destruction of participant `api/v2`. The cross still renders. Its saved geometry asks for `destroy:api/v2`, while partNodesOf indexes the node under `destroy:api%2Fv2`. Clicking the cross cannot select its destroy mark.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/parts.ts
- size: function
- cause: saved mark grips use the legacy part key
- confidence: sure

## Moving an activation bar to a new node ID deletes children attached to the bar
- where: packages/diagram/src/sequence/rebuild.ts:111 (rebuildParts)
- scenario: Add an annotation as a scene child of the second of two activation bars. Delete the first bar's marks. The surviving bar moves from `act:1` to `act:0`. The rebuild retargets explicit dependency arrays, then removes `act:1` with its subtree, so the annotation disappears even though its bar survived.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rebuild.ts
- size: function
- cause: parent relationships are omitted from part migration
- confidence: sure

## Hit priority follows the root layer even when the pressed part paints on a higher layer
- where: packages/diagram/src/sequence/layer.ts:178 (drawnRoots)
- scenario: Overlap two sequences and raise the lower sequence's note onto a layer above both roots. Press the note where it covers the upper sequence's note. The upper root wins the press, so dragging moves the note behind the one the pointer is on. The scene supports moving individual sequence parts to higher layers and rebuilds preserve that choice.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: function
- cause: hit order ranks roots instead of the visible parts that claim the press
- confidence: sure

## A visible lost-message cross cannot be picked once its line is hidden
- where: packages/diagram/src/sequence/layer.ts:158 (rootRegions)
- scenario: Hide the line node of an unlabeled, unnumbered lost message while leaving its separate cross node visible. The cross stays painted and has no native pick target. The sequence layer offers no region for the message at that cross.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: function
- cause: message visibility checks omit the separate cross nodes
- confidence: sure

## Reordering a copied lost message's children swaps the identities of its line and cross
- where: packages/diagram/src/sequence/parts.ts:54 (partNodesOf)
- scenario: Duplicate a sequence containing a lost message, then use scene.reorder to bring the copied message's line above its cross. Copied IDs are scene-minted. Both nodes have the same drawnBy key, so the cross is returned as the line. Hiding just the line now leaves the line and end grips active, and the next rebuild transfers the hidden state to the cross.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: sibling order supplies the only distinction between copied line and cross nodes
- confidence: sure

## A data replacement that copies its steps drops state on surviving mark-opened bars
- where: packages/diagram/src/sequence/rebuild.ts:28 (activationOpeners)
- scenario: Hide an activation bar opened by an explicit activate mark and attach an external scene node that depends on it. Submit a structured clone of the sequence with an unrelated participant rename through commitSequence. The activation still has the same opener, participant, and place, but the old bar is deleted along with its dependent and recreated visible. Message-opened activations survive the same kind of immutable replacement.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/types.ts, packages/diagram/src/sequence/authorSteps.ts
- size: design
- cause: explicit mark identity exists only as a JavaScript object reference
- confidence: sure

## Locking an unrelated direct child makes the entire sequence uneditable
- where: packages/diagram/src/sequence/layer.ts:72 (sequenceLocked)
- scenario: Attach a scene annotation directly under a sequence root and lock the annotation. Sequence grips vanish, and commitSequence ignores edits even to unrelated message text. Rebuild explicitly preserves ordinary children and the lock contract applies to the root and its sequence parts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: line
- cause: all direct children are treated as sequence parts by the lock check
- confidence: sure

## A locked foreground sequence lets presses edit a sequence behind it
- where: packages/diagram/src/sequence/layer.ts:208 (indexOf)
- scenario: Overlap two sequences so that a visible note in the front sequence covers a message end in the back sequence. Lock the front sequence or one of its parts. A press over the note now takes the back message end and can reconnect it. The sequence authoring hit path treats the same locked foreground sequence as covering the back sequence.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: function
- cause: hit testing filters out locked roots before resolving occlusion
- confidence: sure

## Rebuild can overwrite an unrelated node at a new generated part ID
- where: packages/diagram/src/sequence/rebuild.ts:117 (rebuildParts)
- scenario: Use sequenceSpecs to add an empty sequence rooted at `seq` and another independent sequence rooted at `seq/msg:m1`. Both roots have unique IDs at creation. Insert the first sequence's message `m1`. The rebuild finds the second root at the message ID and overwrites its data and pose as if it were an existing part of the first sequence, leaving the second sequence's children attached to a node that no longer holds their model.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rebuild.ts
- size: function
- cause: existence at a generated ID is treated as proof of ownership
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

<!-- done: 10 findings, files read: 11 -->
