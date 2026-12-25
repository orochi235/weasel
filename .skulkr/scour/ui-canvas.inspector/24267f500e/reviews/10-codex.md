## Deleting the draft targets can redirect a pending commit to their replacement selection
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:98 (commit)
- scenario: A live field drafts against A, then A is deleted and selection moves to B before the same field finishes → prune removes the entire draft entry and the commit falls back to B. An edit that started on A should have no surviving targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty tracked edit conflated with a new edit
- confidence: likely

## Canceling two drafts on the same data object can leave an earlier draft stored
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:94 (cancelAll)
- scenario: Two custom controls draft different leaves of the selected node's data, first title then radius, before the panel unmounts → canceling title first skips it because radius replaced the data reference, then canceling radius restores the snapshot already containing the title draft. Both drafts should be removed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-root snapshots restored in insertion order
- confidence: sure

## A live text draft survives when its row disappears from a mounted panel
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:145 (SelectionPanel)
- scenario: Enable live string writes as in SelectionPanel.teardown.test.tsx, type a new Label on A, then clear selection programmatically before blur or idle settlement → the input unmounts and its preview stays on A without an undo entry. The cleanup only runs when the panel or its scene goes away. The disappearing edit should release its draft immediately.
- evidence: read
- severity: medium
- fix: packages/ui/src/useTextDraft.ts
- size: function
- cause: draft cleanup scoped to panel lifetime
- confidence: sure

## Returning a mixed live text field to blank can silently overwrite every value
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:177 (SelectionPanel)
- scenario: Enable live strings and select both fixture rectangles, whose labels are hello and absent. Type a character into the mixed Label, erase it, and blur → the panel has already drafted empty strings into both nodes, while useTextDraft treats blank as its starting text and sends neither commit nor cancel. Both labels remain overwritten without an undo step. The edit should either restore the original heterogeneous values or commit clearing as an undoable change.
- evidence: read
- severity: medium
- fix: packages/ui/src/useTextDraft.ts, packages/ui/src/components/Properties/fieldControls.tsx
- size: function
- cause: mixed start represented as a committed empty string
- confidence: sure

## Canceling a draft after an unrelated write leaves the preview in the document
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)
- scenario: Live-edit data.label, then let a scene command update data.fill on the same node while retaining the draft label. Cancel the text edit → the data reference differs, so restoration skips the entire root and keeps the preview label. Cancellation should preserve the new fill and restore the label.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancellation compares whole roots instead of edited values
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
