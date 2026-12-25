## The Start color slider reports blue for colors it cannot represent
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:90 (HistoryBar)
- scenario: Set Start's fill to a custom green through the inspector. The slider moves to its first stop and announces blue even though the box is green. It should represent the out-of-palette state explicitly. Deleting Start also leaves a working-looking slider whose edits do nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing and out-of-palette values both become index zero
- confidence: sure

## Other insertion tools advance the Add box sequence
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:22 (addedBoxesOf)
- scenario: Draw a box on page two or click the Note stencil in a fresh document, then press B. The first box made by Add box is labeled Box 2 and uses the second palette color. The helper promises to count boxes made by Add box but counts every non-opening box.
- evidence: read
- severity: low
- fix:
- size: design
- cause: creation source inferred from exclusion of opening IDs
- confidence: sure

## 100% zoom jumps away from the page being edited
- where: apps/guide-stoat/src/steps/35-forge/commands.ts:56 (useCommands)
- scenario: Go to page two and choose 100% to inspect it at actual size. The command resets translation to HOME_VIEW along with zoom, showing the start of the document. The zoom control should keep the current viewing area in view when changing scale.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: actual size replaces the entire view
- confidence: sure

## Add box throws when the lane is locked
- where: apps/guide-stoat/src/steps/35-forge/edits.ts:32 (canAddBox)
- scenario: Lock Lane in Paint order while it has space, then press B. The action still reports enabled and addBox calls scene.add with the locked parent. The scene's addPayload refuses the parent by throwing. Add box should be disabled with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the enable check only tests capacity
- confidence: sure

## Drawing a box ignores the entered group
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the group that holds Work and Done, then draw a box inside it with the Box tool. The new box becomes a page-level sibling of the group. The kit insert dep reads insertInto and the container admission policy, whereas the box override supplies only the drag point. The box should be part of the entered group so it moves with that group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert drops the active container from site resolution
- confidence: sure

## Open can replace a document created while the file is still loading
- where: apps/guide-stoat/src/steps/35-forge/file.ts:35 (openFromFile)
- scenario: Choose a large saved document, then use New after the picker closes while file.text is pending. New loads immediately. When the read completes, Open overwrites the new scene and history and reports that the file opened, even though New was the later document command.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/commands.ts
- size: function
- cause: pending file reads have no document replacement guard
- confidence: sure

## Aborting a captured stencil drag can still insert its stencil
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:100 (StencilPalette)
- scenario: Drag a stencil past slop, press Escape while still holding the pointer, then release over the same stencil. Cancel clears the ghost, but only the normal end path suppresses a synthesized click. A click on the same row still triggers ingestion and inserts the box after cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the click path treats a canceled carry as a fresh activation
- confidence: likely

## The last history step survives a document replacement
- where: apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo an edit and choose New. The scene is loaded in place and the history list starts over, but the readout still describes the undo in the previous document until another history step arrives.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/Panels.tsx, apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: function
- cause: readout lifetime follows scene identity across document loads
- confidence: sure

## Start’s color slider attempts to edit a locked box
- where: apps/guide-stoat/src/steps/35-forge/toolbars.tsx:101 (HistoryBar)
- scenario: Lock Start in Paint order and move the Start color slider. The control still sends input to setBoxColor, which calls scene.update on the locked node. The slider should be held while Start cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/edits.ts
- size: function
- cause: slider availability ignores scene locks
- confidence: sure

## Unlocking the backdrop can put dropped images on the backdrop layer
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:24 (BoxInsert)
- scenario: Unlock the backdrop layer in Paint order, then drop an image onto the pasteboard. The image commit delegates to the kit insert, which picks the first unlocked visible layer for a root node. It lands in backdrop rather than boxes, although the override advertises boxes as its insertion layer. The image is absent from the Boxes list, and the next move onto a page has to cross the page’s layer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the layer accessor and delegated commit resolve different insertion layers
- confidence: likely

## Files read

apps/guide-stoat/src/steps/35-forge/ActionButton.tsx
apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/CommandDialogs.tsx
apps/guide-stoat/src/steps/35-forge/DispatchLog.tsx
apps/guide-stoat/src/steps/35-forge/GridField.tsx
apps/guide-stoat/src/steps/35-forge/HistoryPanel.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/SelectionList.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/TreePanel.tsx
apps/guide-stoat/src/steps/35-forge/arrange.ts
apps/guide-stoat/src/steps/35-forge/centers.ts
apps/guide-stoat/src/steps/35-forge/clipboard.ts
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/cursors.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/drawBox.ts
apps/guide-stoat/src/steps/35-forge/edits.ts
apps/guide-stoat/src/steps/35-forge/file.ts
apps/guide-stoat/src/steps/35-forge/fonts.ts
apps/guide-stoat/src/steps/35-forge/handle.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/label.ts
apps/guide-stoat/src/steps/35-forge/lane.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/paint.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/properties.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/shell.ts
apps/guide-stoat/src/steps/35-forge/stencilDrop.ts
apps/guide-stoat/src/steps/35-forge/stencilHandler.ts
apps/guide-stoat/src/steps/35-forge/stencils.ts
apps/guide-stoat/src/steps/35-forge/theme.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx
apps/guide-stoat/src/steps/35-forge/tools.ts

<!-- done: 10 findings, files read: 46 -->
