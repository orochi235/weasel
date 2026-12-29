## Renumbering a surviving activation bar deletes its child annotations or throws
- where: packages/diagram/src/sequence/rebuild.ts:111 (rebuildParts)
- scenario: Add a scene child under the second of two activation bars, then remove the first bar as in rebuild.test.ts. The second bar shifts from act:1 to act:0. retarget visits dependsOn arrays only, so removing act:1 cascades through the child even though its bar survives. With the child locked, removeMany throws because the preflight checked only the closure of the deleted act:0. The surviving bar should retain its child, or the edit should leave the sequence intact if blocked by a lock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent links omitted from part migration
- confidence: sure

## Renumbering an activation leaves its own dependencies behind
- where: packages/diagram/src/sequence/rebuild.ts:103 (rebuildParts)
- scenario: Set act:1 to depend on an external mark with Scene.setDependsOn, then remove an earlier bar so act:1 migrates to act:0. The rebuild captures only hidden and layer from act:1, so the newly built act:0 has no dependency on the mark. Deleting the mark no longer cascades to the bar as it did before the edit. The dependency should follow the surviving bar.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: migration copies incoming references and only two node fields
- confidence: sure

## A visible lost-message cross has no grip when its line is hidden
- where: packages/diagram/src/sequence/layer.ts:158 (rootRegions)
- scenario: Draw an unlabeled lost message with autonumber off and hide its line node while leaving its /cross node shown. The cross is still visible, but messageReach gets no visible component and the layer supplies neither a step grip nor an end grip. The visible message part should remain selectable through the sequence layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cross parts omitted from visibility and reach checks
- confidence: sure

## Saved destruction crosses with slashes in participant IDs lose their grip
- where: packages/diagram/src/sequence/layer.ts:149 (rootRegions)
- scenario: Open a scene saved by the previous sequenceSpecs implementation with a destruction on participant api/v1. The persisted geometry contains destroy:api/v1, while partNodesOf maps the existing cross node under destroy:api%2Fv1. The raw geometry key finds no node, so clicking the visible cross cannot select it until a rebuild. The legacy geometry and node lookup should resolve the same cross on load.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/parts.ts
- size: function
- cause: persisted grip keys bypass part ID migration
- confidence: sure

## Overlapping sequence grips follow root layers instead of the parts' paint order
- where: packages/diagram/src/sequence/layer.ts:178 (drawnRoots)
- scenario: Overlap two notes from two sequences on main, then raise only the lower root's note body to over using Scene.setLayer. Its note is now painted on top, but the layer still sorts the roots by their unchanged rank and returns the upper root's note at that point. Clicking the visible top note should address its own sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit priority computed from root layer
- confidence: sure

## Copied lost-message lines and crosses are confused after reordering
- where: packages/diagram/src/sequence/parts.ts:52 (partNodesOf)
- scenario: Duplicate a sequence with a lost message using copyOps, then reorder the copied cross before its line using Scene.reorder. Both nodes have the same drawnBy key, so the first copied node is reported as the line. Hiding the physical line now leaves its full grip active through the visible cross, and a rebuild can apply a node's hidden state to the opposite part. A copied node's role should survive sibling reordering.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/trait.ts
- size: design
- cause: copied parts distinguished only by sibling order
- confidence: sure

## Moving an activation opener can strand its closing mark
- where: packages/diagram/src/sequence/edit.ts:150 (moveStep)
- scenario: Insert a call that activates B, followed by a valid standalone deactivate on B. Drag the call below the deactivate. moveStep checks create marks only, so the deactivate now draws nothing and B's activation runs from the call to the foot. Authoring already refuses to insert the same deactivate where it would close nothing. The move should uphold the same rule for a previously valid closing mark.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/columns.ts
- size: function
- cause: move preserves create validity only
- confidence: sure

## A new sequence part can overwrite an unrelated scene node
- where: packages/diagram/src/sequence/rebuild.ts:117 (rebuildParts)
- scenario: Create a sequence with ID seq and an unrelated scene node with explicit ID seq/msg:request. Then insert a message with ID request into the sequence and commit. The rebuild finds that global node ID and replaces its data and pose without reparenting it, corrupting the other node and leaving the sequence without the expected child. A part ID collision should be resolved or rejected before mutating the existing node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: existing ID treated as proof of part ownership
- confidence: sure

## Committing copied data discards standalone activation bar state
- where: packages/diagram/src/sequence/rebuild.ts:27 (activationOpeners)
- scenario: Hide a bar opened by a standalone activate mark and attach a dependent annotation as in rebuild.test.ts. Read the sequence data, structuredClone it, change one participant's label, and commit the new data. The mark is unchanged in value and position, but partsKept compares its object identity. It deletes the previous bar and its dependent, then creates a visible replacement. A data-only label edit should preserve the bar and its scene state.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/types.ts
- size: design
- cause: standalone mark identity depends on object references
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
