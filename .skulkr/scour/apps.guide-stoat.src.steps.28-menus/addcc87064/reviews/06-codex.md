## Add box remains enabled when the lane is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)
- scenario: Lock Lane in Paint order while it has an empty slot, then press Add box. The action advertises availability and attempts to add a child to a locked parent. It should refuse with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: availability only checks capacity
- confidence: sure

## The Start color slider tries to edit a locked box
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:79 (setBoxColor)
- scenario: Lock Start or its page in Paint order and move Start's color slider. The slider stays interactive and calls the guarded scene update on a locked node. It should be disabled while the box cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx
- size: function
- cause: slider ignores effective lock state
- confidence: sure

## Boxes drawn inside an entered group are inserted outside it
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw with the Box tool. The custom insert resolves the page using the press position and parents the new box to that page. It should use the entered container and convert the pose to its frame, as regular canvas insertion does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert omits insertInto
- confidence: sure

## Overview resizing bypasses the main canvas minimum box size
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:303 (StoatEditor)
- scenario: Select a box and resize it below 60 by 40 using the overview. Both canvases edit the same box, but only the main canvas receives the minimum-size behavior. The same resize limit should apply in either canvas.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overview omits selectTool options
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:112 (StoatEditor)
- scenario: Turn off page-1 in Paint order. The scene hides its content, while the independent paper layer and DOM caption still draw the page on the main canvas and the overview still draws its paper. The page's visibility control should hide its visual representation as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper and caption use unfiltered placed pages
- confidence: sure

## An older Open can overwrite a newer Open
- where: apps/guide-stoat/src/steps/28-menus/file.ts:24 (openFromFile)
- scenario: Choose a large saved document, then open a small one before the first file's text has finished loading. The picker releases its guard when the file is chosen, so both reads can run. If the first read finishes last, it replaces the newer scene, history and status. The latest Open should own the replacement.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/commands.ts
- size: function
- cause: asynchronous reads have no request ownership
- confidence: sure

## Open accepts scene documents with incompatible box data
- where: apps/guide-stoat/src/steps/28-menus/file.ts:29 (openFromFile)
- scenario: Open a valid Weasel scene document from a consumer whose box nodes use data such as { role: 'box', color: '#ffffff' }. The generic arguments do not validate node data. Open installs the document and the Boxes inspector can then throw on data.fill.paint when the box is selected. Open should reject incompatible data before replacing the scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic decode substitutes for application schema validation
- confidence: sure

## A picture covering a box prevents a connection even when the endpoint snaps to the box
- where: apps/guide-stoat/src/steps/28-menus/connect.ts:58 (connectAction)
- scenario: Drop a picture over part of a box so it covers the center, then drag a connection to the visible part near that center. The box offers its center and the preview snaps there, but the drop picks the picture and silently creates no link. The box-only target search should skip non-box nodes or refuse that snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target picking filters links only while snapping offers boxes
- confidence: sure

## The layout cannot fit its panels in a narrow host
- where: apps/guide-stoat/src/steps/28-menus/Stoat.css:88 (.stoat-main)
- scenario: Open the step in a 768px-wide frame or widen the sidebar in a modest desktop window. The fixed 560px stage, nonshrinking sidebar and divider exceed the available width, pushing the controls beyond the app frame. The body needs an overflow or responsive layout that keeps the panels reachable.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed stage and sidebar have no narrow-width layout
- confidence: sure

## The color slider displays blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Run Recolor until Start gets Done's gradient, or set an arbitrary fill in Style. The color slider places its thumb at blue and reports blue as the value even though Start has a different fill. It should expose that the current fill is outside the slider's palette.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unmatched fills are coerced to the first color
- confidence: sure

## Files read
apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/tools.ts
<!-- done: 10 findings, files read: 40 -->
