## The Sections story discards edits when its story renderer runs again
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:187 (Sections render)
- scenario: Edit Width in Sections, then trigger a story rerender without remounting it. The inline scene factory supplies a new node with width 220, discarding the edit. The edited scene should survive the rerender, as in Conditions and HeadingControl.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scene allocated during render
- confidence: sure

## A panel cannot create a nested property on a node with absent data
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)
- scenario: Route a node with undefined data by its structural kind and expose a string leaf for data.style.label. The panel displays the unset leaf, but committing a label passes undefined to setAtPath, whose Object.hasOwn(root, 'style') check throws. The write should create the missing records and store the label.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unchecked nullable root passed to nested path setter
- confidence: sure

## An unrelated edit makes a live draft permanent and changes the undo baseline
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites restore)
- scenario: Preview a change of pose.x from 10 to 20, then update the same node's data.label while the preview is active. Canceling skips the restore because data now has a different identity, leaving x at 20. Committing x at 30 instead records 20 as the undo baseline. The label edit should survive and the x edit should still cancel or undo back to 10.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draft ownership checked against entire pose and data identities
- confidence: sure

## Draft bookkeeping accumulates deleted nodes in a long-lived panel
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:165 (leafWrites draft)
- scenario: Select successive nodes, drag the same live slider away and back so it sends drafts but no commit, then delete each node. Each ID and its before/after snapshots stay in the per-path map until a later commit, reset, or cancel of that path. The map grows with deleted nodes even though their gestures have ended.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: no cleanup for drafts that end without a commit
- confidence: sure

## A live edit can commit to a node selected after the edit started
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:165 (SelectionPanel)
- scenario: Start dragging a numeric property slider on A, then change the selection programmatically to B of the same kind while the pointer is held. The row and numeric control keep the same React keys. The next slider input or release uses the new source and writes to B, although the gesture began on A. The in-flight edit should end with A or be canceled on selection change.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
- size: design
- cause: edit targets follow the current render without resetting numeric controls
- confidence: sure

## Closing the inspector leaves a live typed preview in the document
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:130 (SelectionPanel)
- scenario: Configure panel number fields for live typing, type a valid new value, then programmatically close the inspector before blur or the idle commit. The typing timer is canceled on unmount, but the panel discards its write helper without restoring the draft. The document keeps the new value with no undo entry. Abandoning the control should restore its pre-edit value.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts
- size: function
- cause: panel teardown drops draft ownership without rollback
- confidence: sure

## The SelectedRows story cannot toggle off its initially marked Position row
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx:157 (SelectedRowsStory)
- scenario: Cmd-click or Ctrl-click Position when the story opens. The selected key is pose.y, but the panel reports the paired row as pose.x. The story adds pose.x, and future modifier clicks only toggle pose.x, leaving pose.y to keep the row marked. The first modifier click should remove the Position mark and leave Appearance marked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial mark uses a different key from the row toggle
- confidence: sure

## Pressing a marked paired row reports a selection change before the click
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:151 (SelectionPanel)
- scenario: Supply marked={['pose.y', 'appearance']} and press Position to begin dragging the marked rows. The rendered row is marked under pose.x, but useSelectedRow checks the raw keys and reports pose.x on pointerdown. This can collapse the multi-mark before the drag starts. The panel promises to defer a press on one of several marked rows until click.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: gesture state checks raw marks against canonical row keys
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
packages/ui-canvas/src/components/inspector/SelectionPanel/nodeModel.ts
packages/ui-canvas/src/components/inspector/SelectionPanel/scopes.ts
packages/ui-canvas/src/icons.gen.ts
packages/ui-canvas/src/index.ts
packages/ui-canvas/src/kitIcons.ts
packages/ui-canvas/src/pbt.fixture.ts
packages/ui-canvas/src/testing/rectScene.ts
packages/ui-canvas/src/testing/withIcons.tsx

<!-- done: 8 findings, files read: 17 -->
