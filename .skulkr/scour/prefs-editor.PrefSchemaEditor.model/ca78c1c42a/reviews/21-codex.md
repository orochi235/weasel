## Newly unplaced groups begin folded
- where: packages/prefs-editor/src/PrefSchemaEditor/UnplacedTree.tsx:56 (UnplacedTree)
- scenario: Move a nested group off its page after the editor mounts with an empty Unplaced list → the new branch starts closed and hides its children. The initial rows start open, and newly arriving rows should get the same default until the reader folds them.
- evidence: read
- severity: low
- size: function
- cause: open paths captured at mount
- confidence: sure

## Pinned preview jumps in right-to-left layout
- where: packages/prefs-editor/src/PrefSchemaEditor/useHeldPlace.ts:26 (useHeldPlace)
- scenario: Start a drag in a wide RTL preview with a centered form → the hook measures the physical left inset and applies it as the right inset through the held style. If the form grows when a drop placeholder appears, its left edge shifts and subsequent hit testing sees a different position under the stationary pointer.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/PrefSchemaEditor.module.css
- size: function
- cause: physical offset applied as a logical margin
- confidence: sure

## A preview drop rejects a rendered object field with a dotted key
- where: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts:22 (previewTarget)
- scenario: Put an open object named `stroke` on a page and add its field with the supported key `dash.length`. Drag a pref beside that field in the live preview → the marker names `page.stroke.dash.length`, but lookup searches for separate `dash` and `length` nodes and rejects the seam. The structure tree can drop beside the same field.
- evidence: read
- severity: medium
- size: function
- cause: form value paths interpreted as tree paths
- confidence: sure

## A preview drag cannot pick up an object field with a dotted key
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:75 (usePreviewDrag)
- scenario: Drag the label of the `dash.length` field of an open `stroke` object → the handler splits the rendered path into separate keys and finds no source node, so the row cannot be dragged from the preview.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/previewDrop.ts
- size: function
- cause: form value paths interpreted as tree paths
- confidence: sure

## An unplaced pref with a host key such as line-width throws on drop
- where: packages/prefs-editor/src/PrefSchemaEditor/usePaletteDrop.ts:54 (usePaletteDrop)
- scenario: Supply an Unplaced pref keyed `line-width` in the host's PrefGroup and drag it into a page → the drop accepts the node, preserves the invalid key, and calls addNode, whose key validation throws. The editor already normalizes host keys on the copy path.
- evidence: read
- severity: medium
- size: line
- cause: raw host key bypasses normalization
- confidence: sure

## A canceled preview drag leaves the hovered page selected
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDropZone.ts:84 (usePreviewDropZone)
- scenario: Turn off Select what is dropped, pick a pref, then hover a different page's rail entry with a drag until it opens. Cancel the drag or release outside a valid target → the page selection replaces the original selection and the saved selection is discarded. Opening a page while aiming should preserve the original selection when the drag makes no edit.
- evidence: read
- severity: medium
- size: function
- cause: selection restoration requires a valid target
- confidence: sure


## A removed drag source can crash the structure tree
- where: packages/prefs-editor/src/PrefSchemaEditor/treeDropRules.ts:14 (treeDropRulesFor)
- scenario: Begin dragging a pref, then let the controlled host replace the schema and remove that pref before moving over another group → Tree keeps the drag ids captured at the beginning. The current rules look up the removed id and send undefined to fitsUnder, which dereferences it as a schema node.
- evidence: read
- severity: medium
- size: function
- cause: captured drag ids assumed to exist in the current schema
- confidence: sure

## A copy drag can validate an obsolete source and then throw
- where: packages/prefs-editor/src/PrefSchemaEditor/usePreviewDrag.ts:124 (usePreviewDrag)
- scenario: Alt-drag a leaf while the host replaces it at the same path with a group. Drop into an open object → the target accepts the captured leaf, the existence check accepts the replacement group, and copyNodes tries to put that group into the object and throws.
- evidence: read
- severity: medium
- size: function
- cause: validation and commit read different source nodes
- confidence: sure

## A previous submission's acknowledgement can clear a newer submission
- where: packages/prefs-editor/src/PrefSchemaEditor/useDocument.ts:146 (useDocument)
- scenario: Send A and let its promise resolve. Make another edit and send B while the host is still applying A. The host then acknowledges A and updates the baseline before B's promise resolves → the effect takes A, and B's completion reuses that same acknowledgement to take B against A's baseline. B's sent record is dropped before its own acknowledgement.
- evidence: read
- severity: medium
- size: design
- cause: acknowledgement counter does not identify the submission consumed
- confidence: sure

## Undo across assets restores only the selection of the asset shown
- where: packages/prefs-editor/src/PrefSchemaEditor/useAssetView.ts:95 (useAssetView)
- scenario: Pick a row in asset A, switch to B and edit it, then change A's selection before undoing B. The history snapshot includes both selections, but undo applies only B's saved paths. The next history record still carries A's newer selection instead of the selection saved with the undo step.
- evidence: read
- severity: low
- size: function
- cause: restored selections for other assets are discarded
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

<!-- done: 10 findings, files read: 36 -->
