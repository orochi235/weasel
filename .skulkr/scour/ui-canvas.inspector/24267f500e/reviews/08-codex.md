## A scene edit on another field can make a canceled draft permanent
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:55 (putBack)
- scenario: Live-type a new label on a selected node, then let a host update its fill before canceling the label edit. The fill update replaces the data object while preserving the draft label. Cancel skips the entire data object, leaving the draft label saved without an undo step. Cancel should restore the label and preserve the new fill.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draft ownership tracked at root object granularity
- confidence: sure

## A pending edit can commit to a different node after its original target is deleted
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/leafWrites.ts:98 (commit)
- scenario: A host deletes the only node targeted by a live draft and selects another node with the same field before the pending commit arrives. Pruning removes the edit, so commit uses the new selection and writes the old edit to the replacement target. An edit whose original targets are all gone should write to no node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning erases the distinction between a new edit and a draft with no surviving targets
- confidence: sure

## Hiding a live text row leaves its draft in the scene
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:145 (SelectionPanel)
- scenario: With live text input enabled, type into a conditional label field and have the host change the condition so the row disappears before blur or idle settle. The string control unmounts and its idle work is cleaned up, but the panel stays mounted and only calls cancelAll when its scene changes or it unmounts. The last preview remains in the scene without a committed edit. Removing the row should cancel its draft.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: draft lifetime tied to the panel instead of the editing control
- confidence: sure

## The Scale field accepts edits that have no effect on a sized text range
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:112 (CHARACTER_OPTIONS)
- scenario: Give a selected range an explicit 18-unit Size, then set Scale to 50%. The strip accepts and stores 50%, but runFontSize returns the explicit 18 before considering fontScale. The Scale field should indicate that explicit Size takes precedence or apply the relative size instead.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/CharacterOptions/CharacterOptions.tsx
- size: design
- cause: relative and absolute size exposed as independent effective controls
- confidence: sure

## A declared-field edit can use the destination kind's settle callback
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:56 (writeLeaf)
- scenario: A host routes nodes with a declared clip to one kind and nodes without one to another, using the node argument of its classifier. Clearing clip from the clipped kind's schema writes clip before resolving settle, so it runs the unclipped kind's callback or skips settling altogether. The callback of the properties entry used for the edit should settle it, as happens for a data or pose write that changes the routed kind.
- evidence: read
- severity: low
- fix:
- size: line
- cause: settle lookup uses different node snapshots depending on the edited root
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
