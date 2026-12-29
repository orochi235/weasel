## Removing an earlier alt branch transfers the removed label's scene state to the surviving label
- where: packages/diagram/src/sequence/rebuild.ts:52 (partsKept)
- scenario: Create a two-section alt with labels "ok" and "error", hide the "ok" label node, and remove the first section with removeSection. The "error" label takes the old /label:0 node and is hidden. A node anchored to the original "error" label is removed with /label:1. The surviving label should retain its visibility and attached nodes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorSteps.ts, packages/diagram/src/sequence/specs.ts
- size: design
- cause: section indices serve as persistent part identities
- confidence: sure

## Renumbering activation bars drops their outgoing scene dependencies
- where: packages/diagram/src/sequence/rebuild.ts:101 (rebuildParts)
- scenario: Draw sequential activations A and B, set B's bar to depend on a node outside the sequence with scene.setDependsOn, then insert an earlier completed activation C. B moves from act:1 to act:2. Rebuild snapshots its hidden flag and layer, adds act:2 with no dependsOn, and leaves the old dependency on act:1, which now draws A. B should retain its dependency and A should retain its own.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only incoming dependencies and two node fields follow a renumbered bar
- confidence: sure

## Rebuild can throw while reordering a locked child outside the sequence's generated parts
- where: packages/diagram/src/sequence/rebuild.ts:129 (rebuildParts)
- scenario: Draw participants A and B with no steps, insert an ordinary child just after B's lifeline, and lock that child. Move B before A. The lifeline prefix changes from [A, B, child] to [B, child, A]. The loop first brings B forward, then calls scene.reorder on the locked child. The scene refuses the call and the edit throws. Moving A after the child would achieve the intended order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reorder loop treats all children as writable
- confidence: sure

## Committing rebuilt sequence data discards bars opened by unchanged standalone marks
- where: packages/diagram/src/sequence/rebuild.ts:26 (activationOpeners)
- scenario: Draw a sequence with a standalone activate mark, hide its bar, then commit from a structuredClone of the data after changing a participant label. The activation at the same place with the same contents gets a different object key. Rebuild deletes and recreates the bar, unhides it, and deletes its dependent nodes. The same edit using structural sharing preserves the bar. commitSequence accepts either representation.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: object identity is the only correspondence for standalone activation marks
- confidence: sure

## A raised sequence part loses its affordance when the view excludes the root's layer
- where: packages/diagram/src/sequence/layer.ts:180 (drawnRoots)
- scenario: Leave a sequence root on main, raise its note body and text to over with scene.setLayer, and show only over in a canvas view's layer filter. The note can paint on over. The root fails shown(placed.id) on main, so its note has no hit region and cannot be selected or dragged through the sequence layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a part's hit eligibility requires the root's layer to paint
- confidence: sure

## The sequence affordance can select a head underneath the head that was pressed
- where: packages/diagram/src/sequence/layer.ts:179 (drawnRoots)
- scenario: Place two sequences on main with their A heads at the same position, and raise the earlier sequence's head and its text to over. With both layers painted, the raised head covers the other one. Hit resolution ranks the two roots by their main layer and chooses the later root first, so the press selects or drags the covered head.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit order uses root layer rank instead of the hit part's paint order
- confidence: sure

## A visible lost-message cross stops taking presses when its line is hidden
- where: packages/diagram/src/sequence/layer.ts:158 (rootRegions)
- scenario: Draw an unlabeled lost message, leave autonumber off, and hide only its line with scene.setHidden. Its separate /cross mark remains visible. The affordance sees no line, text, or number, and emits no region for the visible cross. Pressing the only visible mark of that message should still select it.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: function
- cause: message hit geometry omits the cross nodes
- confidence: sure

## Copied lost messages can have their line and cross identities swapped
- where: packages/diagram/src/sequence/parts.ts:54 (partNodesOf)
- scenario: Raise a lost message's line above its cross in sibling order with scene.reorder and copy the sequence. The copied children have minted node ids. The copied cross and line share a drawnBy key, so matching them against generated spec order resolves the cross as the line. With the original line hidden, the copy then exposes line and end hit regions as if the line were visible. Rebuilding also transfers the hidden flag to the cross.
- evidence: read
- severity: low
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: indistinguishable traits are matched by mutable sibling order
- confidence: sure

## Moving the only visible member can drop an imported participant box
- where: packages/diagram/src/sequence/edit.ts:169 (settleBoxMembership)
- scenario: Import participants A, B, and C with a box whose members are [A, missing]. The JSON format accepts unresolved box members and layout draws a singleton box around A. Move A after C. The stale id counts as another member, so A leaves the box and the box has no known members left to draw. It should follow A like a singleton box whose only stored member is A.
- evidence: read
- severity: low
- fix:
- size: function
- cause: singleton membership counts ids layout ignores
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
