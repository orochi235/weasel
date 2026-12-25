## Canceling overlapping drafts can leave a canceled edit in the scene
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:94 (leafWrites)
- scenario: Custom controls draft X and then Y on the same selected rectangle before either commits. On panel teardown X's restoration skips the pose because Y replaced it, then Y restores the pose containing X's draft. The rectangle keeps X's uncommitted position after both edits are canceled.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: overlapping edits snapshot whole roots independently
- confidence: sure

## Paint kind history carries across documents with the same selected node IDs
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:155 (SelectionPanel)
- scenario: In document A, switch a distinctive gradient to a solid. In the same mounted panel, replace the scene with document B whose selected node has the same ID and a solid fill. The paint control keeps its key and can restore A's gradient stops when the user chooses a gradient in B. A new scene should start with its own paint history.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: paint control identity omits the scene
- confidence: sure

## Cancel and undo can preserve an uncommitted value after an unrelated same-root edit
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)
- scenario: Live-draft X from 10 to 20. A separate scene edit changes Y by spreading the current pose, preserving X at 20. Canceling X leaves it at 20 because the pose identity changed. Committing X at 30 and undoing also returns to 20. Both should restore X to 10 while preserving the new Y.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: restoration compares entire root identities
- confidence: sure

## Deleting every draft target retargets its final commit to the new selection
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:98 (leafWrites)
- scenario: A custom control drafts a value on A. Delete A and select B before the control delivers its final commit. Pruning discards the empty edit and commit falls back to B, changing a node that never participated in the gesture.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: an exhausted edit is indistinguishable from a new edit
- confidence: sure

## Locked values can keep a successful reset offered indefinitely
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:154 (SelectionPanel)
- scenario: Pass a selection containing an unlocked rectangle and a locked rectangle with a nondefault width, and give the width a resettable section. Reset the section. The unlocked width reaches its default, but the reset stays available because eligibility is computed from both records and the locked record can never change through the panel.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PanelCells/panelCells.ts
- size: function
- cause: reset eligibility includes nodes excluded from writes
- confidence: sure

## Files read

packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts
packages/ui-canvas/src/components/inspector/CharacterOptions/index.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.module.css
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.module.css
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx
packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/declaredFields.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/index.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/nodeModel.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/scopes.ts
packages/ui-canvas/src/icons.gen.ts
packages/ui-canvas/src/index.ts
packages/ui-canvas/src/kitIcons.ts
packages/ui-canvas/src/pbt.fixture.ts
packages/ui-canvas/src/testing/rectScene.ts
packages/ui-canvas/src/testing/withIcons.tsx

<!-- done: 5 findings, files read: 18 -->
