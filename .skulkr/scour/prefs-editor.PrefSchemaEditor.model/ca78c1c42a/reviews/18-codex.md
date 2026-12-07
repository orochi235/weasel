## Dropping an unplaced setting can throw on an overlapping value path
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:50 (usePaletteDrop)
- scenario: In an editor for a section root with a number at `size`, drag a host-supplied unplaced setting keyed `size.width` onto a section. The tree accepts the drop, and uniqueKey returns the unchanged key because there is no exact match. addNode then throws because size.width would write inside size. The drop should allocate a free value path or be rejected.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: drop key allocation checks exact keys while insertion also checks value-path prefixes
- confidence: sure

## The structure tree shows action buttons in an order different from the live preview
- where: packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx:11 (drawnBy)
- scenario: Register two actions in the same group with A before B and set that group's actions leaf to `order: ['B', 'A']`. The preview uses actionsLeafActions and draws B before A, while the structure tree draws A before B under the same leaf. Both should reflect the saved order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structure rows filter by group without applying the leaf's order
- confidence: sure

## Deleting a setting can hand selection to an alias deleted in the same edit
- where: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts:91 (remove)
- scenario: In an open page, put a setting, its alias, and an unrelated setting in that order. Select the first and delete it. heirAfter chooses the alias as the next sibling, then removeInAsset removes both the original and the alias. The selection resolves to the root instead of continuing to the surviving setting.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts
- size: function
- cause: deletion heir is computed without the cascading removals
- confidence: sure

## A preview move that lands in its original position leaves the drag selection behind
- where: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts:60 (moveTo)
- scenario: With Select what is dropped off, select one setting and drag a different setting within the preview so it lands back in the same position. The press selects the dragged setting, then moveTo returns on the unchanged schema before restoring the previous selection.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no-op move returns before selection restoration
- confidence: sure

## A successful submission can miss acknowledgment while the submit promise is pending
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:94 (useDocument)
- scenario: A host waits for the server, updates original and sets taken true, then returns from an async submit handler after another pending operation. The taken effect runs before send records the newly submitted snapshot, so it returns early or consumes an older snapshot. Finishing the handler only updates a ref, and the new submission is never reconciled while taken remains true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acknowledgment only reruns on the taken flag, while successful sends update a ref
- confidence: sure

## Acknowledging a schema submission can discard unsent action catalog edits
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:124 (send)
- scenario: In PrefSchemaEditor, sort the Actions catalog and change a setting, then submit the setting edit. The payload excludes the catalog, but send packs its edited root anyway. When the host updates original and sets taken, afterTaken sees the current catalog as equal to the supposedly sent one and replaces it with the baseline catalog, discarding the sort.
- evidence: read
- severity: high
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx, packages/prefs/src/edit/assetSetCodec.ts, packages/prefs/src/edit/oneAsset.ts
- size: design
- cause: submission reconciliation snapshots assets excluded from the submission
- confidence: sure

## Submission filtering keeps using an asset's old metadata
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:67 (useAssetChanges)
- scenario: Supply `sends={asset => !asset.readOnly}` and lock an edited asset without replacing its root. AssetEditor's default comparator treats the old and new sets as equal. The lock updates in the editor, but the send predicate still receives the old unlocked asset, and submission still includes it. A metadata-only rename likewise leaves the old heading in the changes text.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root equality is used to cache assets later read for metadata
- confidence: sure

## Undo from another asset can reopen a branch that was folded before deletion
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:88 (stepped)
- scenario: In asset A, fold a group and delete it. Switch to B and undo. Undo returns to A, but showing initializes from the stored fold list after deletion, which has forgotten the deleted group. The restored group is open. The hook has the prior root's fold state in openAt, but the cross-asset path skips it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cross-asset history steps skip expansion restoration
- confidence: sure

## Rail hover changes the selection even with Select what is dropped turned off
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:61 (usePreviewDropZone)
- scenario: Turn off Select what is dropped, select a row on one page, then drag a palette item over another page's rail entry until it opens and drop onto that page. The hover selects the page group. The drop suppresses selecting the inserted node, but the group stays selected because beforeOpening is only used for undo and is cleared at drag end. The prior selection should survive the drop.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
- size: function
- cause: the selection changed by hover is only recorded for history
- confidence: sure

## Recreating a removed path can silently select its unrelated replacement
- where: packages/prefs-editor/src/PrefSchemaEditor/useEditorSelection.ts:52 (useEditorSelection)
- scenario: Select a row, then have the host remove it through a controlled schema update and later introduce a different row at the same path. The selection disappears when the path is absent, but returns on the new row without any user pick. An invalidated selection should be removed from the stored selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invalid paths are filtered at render time but retained in storage
- confidence: sure

## Broken aliases in a dialog have no missing-setting warning
- where: packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx:38 (useRowMarks)
- scenario: Load a dialog whose alias points to a removed setting, or add an alias before filling in its target. The preview cannot resolve it, but the tree gives no missing-setting badge. An equally broken pointer in a layout is marked because deadAliases only runs when over is supplied.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing-target validation is restricted to layouts
- confidence: sure

## Mixed defaults can make the Set Auto value switch do nothing
- where: packages/prefs-editor/src/PrefSchemaEditor/autoValueRenderer.tsx:10 (autoValueRenderer)
- scenario: Select two otherwise identical number prefs with different defaults and no auto value. Click Set Auto value. AttributesPane supplies the aggregate default, which is undefined when the defaults differ, so writeAuto clears the value and the switch stays off. Enabling the switch should initialize each pref's auto value from its own default.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx, packages/prefs/src/edit/attrAggregate.ts
- size: function
- cause: the switch initializes every selected pref from one aggregate default
- confidence: sure

## A host update during a preview drag can turn the drop into an exception
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:96 (usePreviewDrag)
- scenario: Start dragging a row in the preview. Before release, have the controlled host remove that row while leaving the destination page in place. The drop uses the captured node and source path, so the destination still validates. moveInAsset then resolves the source against the current schema and throws because the path is gone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: captured drag sources are used after a controlled schema replacement
- confidence: sure

## Pressing a bar control's button can start a layout drag
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:53 (usePreviewDrag)
- scenario: Press the trigger of an enum rendered as a Select in a bar preview and move past the drag threshold. Any button under the bar cell bypasses the control guard, so the selector starts a drag of the enum row. The documented exception is for an action button that has no label to drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bar action detection matches all buttons
- confidence: sure

## Deleting a search result can select a row hidden by the filter
- where: packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts:19 (heirAfter)
- scenario: Put Alpha, Beta, and Alpine in order under an open group, filter for `Alp`, and delete Alpha. Beta is absent from the rendered tree, but heirAfter walks the full schema and selects Beta as the next sibling. The visible next sibling is Alpine.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts, packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx
- size: function
- cause: deletion heir uses the unfiltered schema order
- confidence: sure

## Reverting an invalid key edit leaves a validation error on the original key
- where: packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:13 (useKeyDraft)
- scenario: Edit a row's key to a sibling's key and press Enter to see the collision error. Type the original key again and leave the field. The path never changed, the draft only clears errors when the path changes, and commitKey returns early for the original key. The field still reports the sibling collision while displaying its valid original key.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: line
- cause: validation state survives the no-change commit path
- confidence: sure

## Unplaced search matches can stay hidden under a collapsed group
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:77 (UnplacedTree)
- scenario: Collapse an Unplaced group containing a setting named Snap, then filter the structure for Snap. Filtering retains the group and matching descendant, but the uncontrolled expanded state leaves the group collapsed, hiding the result. The same filter opens matching branches in the Structure tree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: filtered rows reuse uncontrolled expansion without opening retained ancestors
- confidence: sure

## Files read

packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx
packages/prefs-editor/src/PrefSchemaEditor/aliasChoices.ts
packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts
packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx
packages/prefs-editor/src/PrefSchemaEditor/attributeForm.ts
packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts
packages/prefs-editor/src/PrefSchemaEditor/attributeRenderers.tsx
packages/prefs-editor/src/PrefSchemaEditor/autoValueRenderer.tsx
packages/prefs-editor/src/PrefSchemaEditor/defaults.ts
packages/prefs-editor/src/PrefSchemaEditor/editorActions.ts
packages/prefs-editor/src/PrefSchemaEditor/editorPrefs.tsx
packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts
packages/prefs-editor/src/PrefSchemaEditor/iconPickerModel.ts
packages/prefs-editor/src/PrefSchemaEditor/nodeIcon.tsx
packages/prefs-editor/src/PrefSchemaEditor/paneWidths.ts
packages/prefs-editor/src/PrefSchemaEditor/panelPaths.ts
packages/prefs-editor/src/PrefSchemaEditor/pointerDrag.fixture.ts
packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
packages/prefs-editor/src/PrefSchemaEditor/rowSearch.ts
packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx
packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts
packages/prefs-editor/src/PrefSchemaEditor/treeRows.fixture.ts
packages/prefs-editor/src/PrefSchemaEditor/useActionCatalog.ts
packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts
packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts
packages/prefs-editor/src/PrefSchemaEditor/useBundleView.tsx
packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts
packages/prefs-editor/src/PrefSchemaEditor/useEditorSelection.ts
packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts
packages/prefs-editor/src/PrefSchemaEditor/useNodeAdder.ts
packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts
packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts
packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts
packages/prefs-editor/src/PrefSchemaEditor/useRowMarks.tsx
packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts

<!-- done: 17 findings, files read: 36 -->
