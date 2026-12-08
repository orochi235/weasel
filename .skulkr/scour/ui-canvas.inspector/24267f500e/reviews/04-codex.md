## Canceling a preview leaves it in the scene after an unrelated edit to the same node
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:137 (leafWrites.restore)
- scenario: Preview an X drag from 10 to 30, then have another editor change the node's label before pressing Escape. The slider first replays 10 through the draft writer, which replaces the original snapshot with X at 30 because the data reference changed. Cancel then restores that newer snapshot, leaving X at 30. Cancel should restore X to 10 and preserve the label edit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: rollback is gated on whole-node field identity
- confidence: sure

## Returning a slider to its displayed start can leave an untracked edit and retain draft records
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:166 (leafWrites.draft)
- scenario: A slider displays an unset optional number at its fallback position. Drag away and return to that position before release. The drafts write an explicit number, and the slider's unchanged finish sends neither commit nor cancel, leaving the number stored without an undo entry. Repeating no-change drags on distinct selected ids also retains their draft snapshots in the panel until that leaf is committed or canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/InlineRange/useRangeEdit.ts
- size: function
- cause: unchanged release lacks draft finalization
- confidence: sure

## A property entry's settle hook is bypassed for clip and units edits
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:48 (writeLeaf)
- scenario: Register a properties entry with a settle callback that normalizes a node's pose and data after a property edit, and expose a clip or units leaf alongside the ordinary fields. Editing or resetting the declared leaf writes it and continues before reaching settle. The documented settle hook runs on ordinary fields of the same entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: declared fields return before settlement
- confidence: sure

## Editing a nested property throws when the node has no data yet
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:58 (writeLeaf)
- scenario: Route a node by its kind and expose a leaf at `data.style.fontSize` on a scene whose data can be null. The panel reads the field as unset, but entering a size passes null into setAtPath, where Object.hasOwn throws. The editor should handle the absent root as it handles an absent intermediate style object.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PanelCells/model.ts
- size: function
- cause: the write path assumes a non-null root object
- confidence: sure

## Section reset can leave a dependent property above its default based on row order
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:152 (leafWrites.reset)
- scenario: Give Width a default of 10 and a `minAt` that reads Minimum Width, whose own default is 5. With Width at 30 and Minimum Width at 20, reset their section with Width listed first. Width resets against the old minimum and lands at 20, then the minimum resets to 5. It takes a second reset to get Width to 10. Reversing the rows resets both in one click.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dynamic bounds read partially reset records
- confidence: sure

## An active slider can commit to a newly selected node
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:168 (SelectionPanel)
- scenario: Begin a live drag on node A, switch selection to node B with the same schema through an external selection control or keyboard command, then release. The numeric control stays mounted and calls the latest panel handler. That handler reads B from `selection.current`, restores A's draft, and commits the value dragged on A to B. The edit should stay with its original targets or cancel on selection change.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts, packages/ui/src/components/PanelCells/renderLeaf.tsx
- size: design
- cause: draft gesture identity omits the target selection
- confidence: sure

## Locking a node during a draft can strand the preview and throw during cancellation
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/commitLeaf.ts:138 (leafWrites.restore)
- scenario: Preview a pose change, then lock the node before release. The lock can remove the node from the scene selection and unmount the slider. When cancellation reaches restore, it still finds the old node in the draft map and calls the guarded pose setter inside `untracked`. That setter throws on the locked node, after the code has deleted the draft record. The node should stay locked and return to its pre-preview pose.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft rollback runs through the normal edit lock guard
- confidence: sure

## The character schema documents controls it does not provide
- where: packages/ui-canvas/src/components/inspector/CharacterOptions/characterSchema.ts:1 (CHARACTER_OPTIONS)
- scenario: A host follows the schema's promise of one control per run field and passes a range with its own stroke, glyph rotation, or language. The schema emits no controls for those fields, so the host cannot read or edit them with the schema as documented.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the schema summary overstates coverage
- confidence: sure

## A paired row can look selected while pointer handling treats it as unselected
- where: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.tsx:151 (SelectionPanel)
- scenario: Start the Selected Rows story with `pose.y` and Appearance marked. Position renders as selected because X and Y share a row, but the pointer reports `pose.x` and the selection handler checks the raw marked list for that key. Pressing Position immediately collapses the two-row selection instead of waiting for click, and Cmd/Ctrl-click in the story adds the X key instead of removing the visible mark.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/inspector/SelectionPanel/SelectionPanel.stories.tsx
- size: function
- cause: the displayed row uses a canonical key while selection handling uses raw keys
- confidence: sure

## The whole-kit icon description omits package tables callers still need to register
- where: packages/ui-canvas/src/kitIcons.ts:8 (kitIcons)
- scenario: Follow the whole-kit registry description and render a Path Tools control using `path-tools:knead` with only `kitIcons` registered. The icon cannot resolve because none of the five tables supplies that namespace. The icon guide defines the five-table bundle, so the export summary and README should state that scope.
- evidence: read
- severity: low
- fix: packages/ui-canvas/README.md, packages/ui-canvas/src/testing/withIcons.tsx
- size: line
- cause: icon bundle documentation overstates namespace coverage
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

<!-- done: 10 findings, files read: 17 -->
