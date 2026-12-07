## The unplaced filter can hide the rows that match it
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:77 (UnplacedTree)
- scenario: Collapse an unplaced group and search for the name of a child. The filter retains the group and child, but the child stays hidden. The same filter opens every retained branch in the structure tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: search results use uncontrolled folds initialized only on mount
- confidence: sure

## A layout pointer can display its target's name alongside a stale tooltip
- where: packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx:64 (toTreeNodes)
- scenario: A layout pointer has an empty or outdated description and its dialog setting has a current description. The row resolves the setting's name and tags, but the tooltip uses the pointer's description, which can omit or contradict the setting's description.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tooltip reads the unresolved pointer
- confidence: sure

## Deletion can choose an alias that the same edit removes
- where: packages/prefs-editor/src/PrefSchemaEditor/assetEdits.ts:91 (createAssetEdits.remove)
- scenario: Place a setting immediately before its alias, with another surviving row after the alias, then delete the setting. The heir calculation can select the alias, which removeInAsset removes along with the setting. Selection falls back to the root instead of following focus to the surviving row.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/heirAfter.ts
- size: function
- cause: heir calculated before cascading removals are known
- confidence: sure

## The tree rejects new fields in objects that accept moved fields
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:89 (treeTakesNew)
- scenario: In the structure tree, drop a palette field into an open object. The drop is rejected because an object is a leaf, even though its children are editable. Moving an existing field to the same object passes the tree's existing-node check, and Add pref can insert a field there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: leaf test rejects valid child containers
- confidence: sure

## Dropping a palette field can throw on a dotted key clash
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:50 (usePaletteDrop.onDrop)
- scenario: In a property schema that has a number field at `label.x`, drop the built-in Label palette item into the same section. The tree accepts the drop and uniqueKey returns `label`, but addNode's dotted-key validation rejects the prefix of the existing value path. The drop throws before the palette's end notification.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/schemaKeys.ts, packages/prefs/src/edit/schemaEdit.ts
- size: function
- cause: drop key allocation checks exact collisions only
- confidence: sure

## Accepted submissions can erase edits to excluded assets
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:124 (useDocument.send)
- scenario: Edit two assets and supply a sends predicate that excludes the second. Submit and update the baseline with the first asset's accepted edits, then signal taken. Only the first asset was sent, but the saved sent snapshot includes both edited roots. The three-way merge treats the second asset's unsent changes as already accepted and replaces them with its old baseline.
- evidence: read
- severity: high
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx, packages/prefs/src/edit/assetSetCodec.ts
- size: design
- cause: submission snapshot covers more assets than the payload
- confidence: sure

## An acknowledgment arriving before the send promise resolves is missed
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:94 (useDocument)
- scenario: The host incorporates the submission into base and sets taken while the submit handler's promise is still pending, for example while it awaits a follow-up refresh. The effect observes no sent snapshot. When the promise resolves, send only updates refs and storage, so the acknowledgment is never consumed while taken stays true.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: acknowledgment processing depends only on the taken prop
- confidence: sure

## Changes and submission filters use obsolete asset metadata
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetChanges.ts:59 (useAssetChanges)
- scenario: With unsent edits, rename an asset or mark it read-only in the host without replacing its root. The default sameRoots comparison keeps the old asset object. The change heading can retain the old label, and a sends predicate that excludes read-only assets still receives the previous editable asset and sends it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: root equivalence used to cache metadata consumers
- confidence: sure

## Hover-opening a page replaces the selection even when drop selection is disabled
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:61 (usePreviewDropZone)
- scenario: Turn off Select what is dropped, select a row, then drag a palette item over another page's rail entry until the page opens and drop there. The page-opening callback selects that page. The drop suppresses selection of the newly added row, but end clears the saved pre-hover selection without restoring it, leaving the page selected.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx
- size: function
- cause: hover navigation changes selection and only records it for undo
- confidence: sure

## The key field retains an error after reverting to its original value
- where: packages/prefs-editor/src/PrefSchemaEditor/attributeKey.ts:18 (useKeyDraft)
- scenario: Enter a key already held by a sibling and blur to get a validation error. Restore the original key and blur again. The edit correctly does nothing, but the valid original key remains marked invalid until the selection changes.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: line
- cause: draft error resets only on path changes
- confidence: sure

## The structure tree ignores the configured order of an actions leaf
- where: packages/prefs-editor/src/PrefSchemaEditor/structureRows.tsx:38 (drawnActionRows)
- scenario: An actions leaf sets order so Save precedes Open, while the registry lists Open first. The preview resolves the configured order, but the structure expands the same leaf in registry order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tree enumeration filters the group but skips order resolution
- confidence: sure

## Reusing a deleted path revives an old selection
- where: packages/prefs-editor/src/PrefSchemaEditor/useEditorSelection.ts:52 (useEditorSelection)
- scenario: Select a row and have the host replace the schema with one that removes that row. The editor shows the root. If a later host update creates a different row at the old path, it is selected without a pick. The internal selection was filtered for display but never cleared.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing paths remain in stored selection
- confidence: sure

## Ending a structure drag outside every drop zone can leave the preview in drag mode
- where: packages/prefs-editor/src/PrefSchemaEditor/useTreeDragOut.ts:38 (useTreeDragOut.onDragOutside)
- scenario: Drag a structure row over the attributes or export pane without ever entering a valid destination, then release. The preview receives outside.over and sets a home drop even though it returns false. Tree remembers an outside session only when the callback returns true, so its reset sends no null-point notification. The preview stays in its held drag layout after the pointer is released.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tree/useTreeDrag.ts, packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts
- size: function
- cause: rejected hover updates state without registering drag cleanup
- confidence: sure

## The pair editor offers fields that can never share the row
- where: packages/prefs-editor/src/PrefSchemaEditor/attrRenderers.tsx:79 (PairEditor)
- scenario: Pick a number setting on one page and choose a partner on a separate page, or choose a field separated from it by an unpaired visible row. The setting saves the reference and the editor shows the partner as paired, while the form only merges adjacent fields in the same run and renders them separately.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/useSelectedNodes.ts
- size: design
- cause: candidate list ignores the rendering scope and adjacency rules
- confidence: sure

## A valid field drop is rejected beside an object field in the preview
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:28 (previewTarget)
- scenario: In a group schema with an editable object and a visible field directly under it, the form can identify a mark beside that field. Moving an existing pref there is legal in the structure tree, but the live preview rejects it because the destination object is a leaf despite holding the field.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview validation assumes a leaf cannot be a destination parent
- confidence: likely

## Undo across assets can hide the restored selection under a collapsed branch
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:87 (useAssetView.stepped)
- scenario: On asset A, edit a field under an open branch, then collapse that branch and switch to asset B. Undo the edit from B. The editor switches to A and sets the restored selection, but showing reloads A's current folds and does not open the branch above the selected row. The attributes select a field that the structure does not show.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cross-asset history restore sets paths without revealing them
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
<!-- done: 16 findings, files read: 36 -->
