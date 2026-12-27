## The Note and Mark tools can edit a sequence behind a locked one

- where: packages/diagram/src/sequence/authorActions.ts:51 (clickOf)
- scenario: Put two sequence roots in the same area and lock the front one. Click inside both roots with the Note or Mark tool. The hit test skips the locked root and the action edits the rear root. The Participant action at the same point recognizes the front root and leaves the sequences alone.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/authorDrags.ts
- size: function
- cause: lock filtering before picking the topmost root
- confidence: sure

## A mark-only sequence gives insertion slots the slivers that slot picking promises to avoid

- where: packages/diagram/src/sequence/authorPlace.ts:81 (slotNear)
- scenario: Use the Mark tool to add an activate and deactivate to a sequence containing no messages or notes. All three insertion slots form one cluster. A Message or Note tool press can select the middle slot only within a roughly three-unit band, since there are no other slots and the function falls back to raw nearest distance. The available row space should be shared across the three slots.
- evidence: read
- severity: medium
- size: function
- cause: no fallback row extent for a solitary slot cluster
- confidence: sure

## A message endpoint preview collapses a self-message to a straight line while it still targets the same lifeline

- where: packages/diagram/src/sequence/actions.ts:123 (endPreview)
- scenario: Grab one endpoint of a self-message and move horizontally by a few units, staying much closer to the current lifeline than to its neighbor. The preview removes the loop and draws a tiny horizontal line. Release there and the self-message is unchanged. The preview should retain the loop while the endpoint still resolves to its original lifeline.
- evidence: read
- severity: medium
- size: function
- cause: preview tests exact endpoint coordinates while commit snaps to a column
- confidence: sure

## A row insertion drag can switch branches when its section index is reused

- where: packages/diagram/src/sequence/authorDrags.ts:45 (slotAnchor)
- scenario: Start drawing a message from the final slot of the middle branch of a three-branch alt. Before release, use removeSection and commitSequence to remove the first branch. The original middle branch moves from index 1 to index 0, but the drag appends to the former third branch, now at index 1. The drag should follow the original branch or decline the edit if that branch cannot be identified.
- evidence: read
- severity: medium
- size: function
- cause: end-of-list anchors retain a mutable section index
- confidence: sure

## Moving a fragment leaves the activation and destruction marks it contains behind in the preview

- where: packages/diagram/src/sequence/actions.ts:48 (carries)
- scenario: Wrap an activate and deactivate in a fragment, then drag its tab vertically. The frame and message rows move with the pointer while the activation bar stays at the old position, then jumps at commit. A destruction cross sourced entirely inside the fragment behaves the same way. These parts carry participant IDs and mark references, so the step-ID filter cannot see that their marks are inside the fragment.
- evidence: read
- severity: medium
- size: function
- cause: drag preview ignores mark references on participant parts
- confidence: sure

## Distinct caller-supplied message IDs can generate duplicate scene node IDs

- where: packages/diagram/src/sequence/authorSteps.ts:70 (insertStep)
- scenario: Use insertMessage with explicit ID "request" and a nonempty label, then insert a second message with ID "request/text". Both IDs are accepted as free. Building the result with sequenceSpecs emits the same child ID for the first message's label and the second message's line. Both messages and the label should survive conversion into a scene.
- evidence: read
- severity: medium
- fix: packages/diagram/src/sequence/specs.ts, packages/diagram/src/sequence/actions.ts
- size: design
- cause: unescaped IDs share the separator used for generated child suffixes
- confidence: sure

## Files read

packages/diagram/src/sequence/actions.ts
packages/diagram/src/sequence/author.ts
packages/diagram/src/sequence/authorActions.ts
packages/diagram/src/sequence/authorDrags.ts
packages/diagram/src/sequence/authorParams.ts
packages/diagram/src/sequence/authorPlace.ts
packages/diagram/src/sequence/authorSteps.ts

<!-- done: 6 findings, files read: 7 -->
