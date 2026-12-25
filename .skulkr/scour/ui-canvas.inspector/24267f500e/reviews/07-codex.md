## Canceling overlapping drafts can leave an uncommitted value in the scene
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:94 (cancelAll)
- scenario: Two live controls draft different fields of the same data object before either settles, for example two custom renderers calling their draft APIs. The second captures the object already containing the first draft. Unmounting the panel restores the first edit before the second, so the identity check skips the first restore and the second restores the first draft's value. Both edits should be canceled.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx
- size: design
- cause: independent whole-root snapshots for overlapping edits
- confidence: sure

## An unrelated data update can make a canceled draft permanent
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)
- scenario: Start a draft on a selected node's data field, then have the host update another property by spreading the current data object. Cancel the draft. The new object still contains the drafted field, but the identity check skips restoring it. The host's other change should survive and the draft should be removed.
- evidence: read
- severity: medium
- size: design
- cause: rollback compares whole-root identity instead of the values the draft changed
- confidence: sure

## Making an editing session read-only can throw during draft rollback
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:68 (restore)
- scenario: Pass an editing session to the inspector, move a live slider, and call the session's setReadOnly(true) before releasing it. SelectionPanel sees the session report the nodes as locked. When the edit cancels, or when the panel unmounts, restore calls the session's gated setPose or update. The session throws even inside unlocked and untracked. The preview should be removed and cancellation should succeed.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editingSession.ts, packages/core/src/core/scene/readOnlyGate.ts
- size: design
- cause: rollback lifts node locks but still calls session-gated writers
- confidence: sure

## Losing every draft target lets the same gesture write to the replacement selection
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:40 (prune)
- scenario: Draft a slider change on one node, then delete that node and select another node of the same kind before the pointer is released. The next draft or commit prunes the empty edit and falls back to the new selection. The replacement node receives the old gesture's value. An edit with no surviving targets should finish without writing.
- evidence: read
- severity: medium
- size: function
- cause: pruning removes the distinction between an exhausted edit and a new edit
- confidence: sure

## Pending text can commit to a newly selected node
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:189 (SelectionPanel)
- scenario: Type in a string field such as Title with the panel's default commit-on-settle policy. Change selection programmatically to another node with the same schema while the field retains focus, then press Enter. Ordinary string controls retain their local draft across selectionKey changes, and no live write captured the original ids, so the write goes to the newly selected node. The pending edit should be dropped or remain tied to its original node.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/renderLeaf.tsx
- size: function
- cause: selection identity only remounts paint controls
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
