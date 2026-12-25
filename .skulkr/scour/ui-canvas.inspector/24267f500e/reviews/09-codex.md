## A live text draft survives the control being removed on selection change
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:145 (SelectionPanel)
- scenario: With live string edits enabled as in SelectionPanel.teardown.test.tsx, type in a field on node A and clear the selection programmatically before blur. The input disappears while the panel stays mounted, so its untracked draft remains on A. Select B and edit the same field, and the outstanding draft can also make the new edit target A.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts, packages/ui/src/components/PanelCells/renderLeaf.tsx
- size: design
- cause: draft cleanup tied to the panel lifetime
- confidence: sure

## Canceling a draft leaves its value behind after another field changes
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)
- scenario: Live-type a draft into data.label, then have a scene update change data.fill by spreading the current data. Unmount the panel before label commits. The new data reference makes putBack skip the entire object, leaving the draft label in the document without an undo step. The fill update and the pre-draft label should both survive.
- evidence: read
- severity: medium
- size: design
- cause: rollback compares whole root identities
- confidence: sure

## Clearing a live mixed string edit can keep an untracked change on blur
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:104 (draft)
- scenario: Select both rects from testing/rectScene.ts, whose labels are "hello" and absent, with live string edits enabled. The mixed field starts with empty text. Type a character, delete it, and blur. Both nodes have now been drafted to the empty string, but useTextDraft.settle sees the starting text and emits neither commit nor cancel. The visible mixed state has been replaced by a document change with no undo step.
- evidence: read
- severity: medium
- fix: packages/ui/src/useTextDraft.ts
- size: function
- cause: no-change blur leaves the draft transaction open
- confidence: sure

## A canceled draft can affect the next node with the same ID
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:34 (prune)
- scenario: Live-type a label on A, delete A, and insert a fresh A before the next panel write. Prune sees an existing ID and retains the previous edit. Committing an edit on a currently selected B at the same path still uses A's old target ID and writes to the replacement A.
- evidence: read
- severity: low
- size: design
- cause: draft targets have no node lifetime identity
- confidence: likely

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

<!-- done: 4 findings, files read: 18 -->
