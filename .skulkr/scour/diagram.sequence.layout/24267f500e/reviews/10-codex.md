## Sequence parts behind a locked diagram still take presses
- where: packages/diagram/src/sequence/layer.ts:208 (indexOf)
- scenario: Stack two identical sequences at the same position and lock the front one. Press the visible front message or head. The layer drops the front root before hit testing and hands the press to the back sequence, so dragging the visible part edits the diagram underneath it. The front part should block that edit, as the authoring hit path in authorPlace.ts does when its top hit is locked.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: function
- cause: lock filtering precedes hit ordering
- confidence: sure

## Autonumber badges can be visible without a press target
- where: packages/diagram/src/sequence/layer.ts:158 (rootRegions)
- scenario: In a numbered sequence, hide a message's line, its label, and the badge ellipse through scene visibility while leaving the badge number text visible. Pressing the visible number finds no message region. The badge text is a separate sibling at /number/text, and visibility for the badge region checks only /number. A visible number should remain a way to grab the message.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/layer.ts
- size: line
- cause: badge hit visibility omits its text node
- confidence: sure

## Hit testing can prefer a diagram painted under the visible part
- where: packages/diagram/src/sequence/layer.ts:176 (drawnRoots)
- scenario: Overlap two sequences on main, with B above A in scene order. Move A's message line to an upper layer, as scene.setLayer allows for an individual part. Press the overlapping line away from its ends. A's line paints on top, but hit testing still orders both sequences by their roots' main layer and returns B's message. The paint order of the participating part should decide.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/layer.ts
- size: function
- cause: hit rank uses root layer instead of part layer
- confidence: sure

## Deleting the first fragment section moves its label state to the next section
- where: packages/diagram/src/sequence/rebuild.ts:49 (partsKept)
- scenario: Create an alt with labeled branches "success" and "failure". Hide the success label and attach a node to the failure label. Use removeSection with index 0 and commit the result. Failure becomes label:0, receives success's hidden state, and its follower is removed with label:1. The surviving branch's label should keep its state and follower when its index changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rebuild.ts, packages/diagram/src/sequence/types.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: label identity follows the section index
- confidence: sure

## Rebuilding from equivalent data can delete explicit activation followers
- where: packages/diagram/src/sequence/rebuild.ts:26 (activationOpeners)
- scenario: Build a sequence with an explicit activate mark and attach a node to its bar. Call commitSequence with the result of a JSON round trip of that sequence, changing just one message label in the data. The explicit opener is a fresh object, so the rebuild removes the original bar and cascades removal to its follower before adding back the same activation at the same place. The bar should retain its state and follower when its opener survives the edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rebuild.ts, packages/diagram/src/sequence/types.ts
- size: design
- cause: explicit mark identity is tied to object references
- confidence: sure

## Reordered lost-message parts are swapped when editing a copy
- where: packages/diagram/src/sequence/parts.ts:47 (partNodesOf)
- scenario: Start with a lost message, move its cross before its line in sibling order using scene.reorder, then duplicate the sequence with copyOps. In the copy the minted nodes for the line and cross share a trait key, so the fallback assigns the copied cross to the line key and the copied line to the cross key. Hiding the copied cross suppresses the line's press regions, and a rebuild transfers line and cross state to the wrong drawings. Matching should survive sibling reordering.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/parts.ts, packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: copied-part identity relies on current sibling order
- confidence: sure

## Rebuilding can overwrite an ordinary scene node whose ID matches a new part
- where: packages/diagram/src/sequence/rebuild.ts:117 (rebuildParts)
- scenario: A scene contains sequence seq and an unrelated mark with explicit ID seq/msg:request. Insert the first sequence message with ID request and commit. The rebuild updates that existing node's data and pose, then tries to reorder it as a child of seq, although its parent and kind were never changed. The unrelated node must survive and the new message must receive an available scene ID or the edit must be refused without changing the scene.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/rebuild.ts
- size: function
- cause: scene ID occupancy is mistaken for part ownership
- confidence: sure

## Moving a fragment can disable a previously effective creation
- where: packages/diagram/src/sequence/edit.ts:122 (keepingCreates)
- scenario: Import a sequence with an effective create of P at the top, followed by a message and a fragment containing a second create of P. Move the fragment before the first create through moveStep. The head moves to the fragment and the originally effective create now draws nothing. The move guard promises to refuse a move that makes an effective create idle, even if the imported sequence already has an idle create. Its count of idle creates stays at one in both orders, so it accepts the move.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/edit.ts
- size: function
- cause: idle counts discard which create drew the head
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

<!-- done: 8 findings, files read: 11 -->
