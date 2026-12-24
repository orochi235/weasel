## Start's color slider presents a working control after Start is gone
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)
- scenario: Open the built-in large document, then operate Start's color slider. It reports the first palette color and accepts input, but no Start box exists and setBoxColor drops every change. The same fallback also reports blue for a Start box painted with a custom color.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/toolbars.tsx
- size: function
- cause: missing target and unmatched paint both treated as palette index zero
- confidence: sure

## Drawn and duplicated boxes change the numbering of boxes added to the lane
- where: apps/guide-stoat/src/steps/36-large/edits.ts:22 (addedBoxesOf)
- scenario: In a new document, click a stencil and then run Add box for the first time. It adds Box 2 in the second slot color although no box has previously been added by the command. The helper counts all boxes outside the four opening IDs rather than the boxes it is documented to count.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/edits.ts
- size: design
- cause: command provenance inferred from exclusion of opening IDs
- confidence: sure

## Resizing a box leaves its label centered in its old bounds
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:50 (BoxInsert)
- scenario: Draw a labeled box, then drag its right resize handle to double its width. The text stays centered in the original rectangle because it lives in a child with an independently stored width. Opening and lane-added boxes have the same fixed child geometry.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/document.ts, apps/guide-stoat/src/steps/36-large/edits.ts, apps/guide-stoat/src/steps/36-large/preset.ts
- size: design
- cause: label dimensions captured only at creation
- confidence: sure

## Add box offers an insertion into a locked lane
- where: apps/guide-stoat/src/steps/36-large/edits.ts:32 (canAddBox)
- scenario: Lock the empty Lane using Paint order and press B. The command passes its capacity check and attempts to insert under a locked parent, which the scene lock guard refuses. The command should report that the lane is locked before attempting the edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/edits.ts
- size: line
- cause: capacity check omits effective lock
- confidence: sure

## Recolor attempts to write locked boxes
- where: apps/guide-stoat/src/steps/36-large/edits.ts:60 (recolor)
- scenario: Lock Work using Paint order and run Recolor. Its batch still contains a setData for Work, so the scene refuses the write. A normal mixed-lock document should allow recoloring editable boxes while respecting the locked ones.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: recolor operands ignore scene locks
- confidence: sure

## Start's color slider attempts writes after Start is locked
- where: apps/guide-stoat/src/steps/36-large/edits.ts:80 (setBoxColor)
- scenario: Lock Start in Paint order and move its color slider. The slider passes a new fill to scene.update, which refuses locked nodes. The control should indicate that the color cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/toolbars.tsx
- size: function
- cause: direct color setter checks role but omits lock
- confidence: sure

## Opening a scene document trusts another application's box data
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Open a structurally valid scene document produced with the kit's typed encoder using a boxes-layer mark whose application data is { role: 'box' } and has no Stoat fill or stroke. The decoder accepts the outer document, Open replaces the current scene, and Stoat's box painter dereferences the missing stroke or fill. The app should reject the incompatible data before replacing the current document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/document.ts, packages/core/src/core/persistence/sceneDocument.ts
- size: design
- cause: generic decoder type argument does not validate application data
- confidence: sure

## A non-box on top of a target box blocks a connection to it
- where: apps/guide-stoat/src/steps/36-large/connect.ts:62 (boxAt)
- scenario: Drop a small picture over the center of an existing target box, then drag a connector to that center. The center is offered for snapping, but the single topmost hit is the picture and the action silently makes no link. The lookup should search for the topmost eligible box, or the snap pass should omit targets that the release cannot accept.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/centers.ts
- size: function
- cause: target role tested after single-hit picking
- confidence: sure

## Hidden boxes still offer connection snap centers
- where: apps/guide-stoat/src/steps/36-large/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work in Paint order and drag a connection past its old center. The source still offers that center because the scene's pose lookup can resolve hidden nodes. The pointer and snap mark can land on an invisible box that the release picker cannot accept.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/centers.ts
- size: line
- cause: snap source omits scene visibility gate
- confidence: sure

## The 100% command moves the viewport back to the document origin
- where: apps/guide-stoat/src/steps/36-large/commands.ts:65 (useCommands)
- scenario: Navigate to the second page and choose 100%. The command replaces the pan and zoom with HOME_VIEW, taking the user back to the first page, whereas the other zoom commands keep the canvas center anchored. The actual-size command should retain the point being viewed while setting the scale to one.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: line
- cause: actual size implemented as full view reset
- confidence: sure

## An earlier Open can overwrite a newer document choice
- where: apps/guide-stoat/src/steps/36-large/commands.ts:42 (useCommands)
- scenario: Choose a large saved file in Open, then run New or Open large document while file.text is pending. When the earlier read completes, it replaces the newer document and overwrites its status. The async Open should commit only while it is still the current document request.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/file.ts
- size: function
- cause: asynchronous Open commits without checking document request order
- confidence: sure

## A modified click on a connection handle is claimed without a matching click binding
- where: apps/guide-stoat/src/steps/36-large/connect.ts:120 (connectContribution)
- scenario: Hold Shift and press and release a connection handle without dragging. The handle claims the pointer press, but the drag binding never runs and the unmodified-only click absorber cannot match. The claimed gesture is dropped with the development warning the absorber is intended to prevent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: line
- cause: click absorber omits modifier coverage
- confidence: sure

## Ending one stencil carry clears another carry's ghost
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:84 (StencilPalette)
- scenario: On a touch screen drag one stencil with each finger. Release either finger while the other is stationary. Its completion removes the single shared ghost, including when the remaining finger most recently supplied the ghost. The other pointer's carry stays active without its preview until it moves again.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
- size: function
- cause: independent pointer sessions share unowned ghost state
- confidence: sure

## A hidden lane remains an active destination for Add box
- where: apps/guide-stoat/src/steps/36-large/edits.ts:27 (laneOf)
- scenario: Hide Lane in Paint order, then click Add box. The command spends a slot and adds an undo entry for a child that cannot be seen. Its availability and destination should account for the effective visibility of the lane.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/edits.ts
- size: line
- cause: lane search includes hidden nodes
- confidence: sure

## Files read
apps/guide-stoat/src/steps/36-large/ActionButton.tsx
apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
apps/guide-stoat/src/steps/36-large/CommandDialogs.tsx
apps/guide-stoat/src/steps/36-large/DispatchLog.tsx
apps/guide-stoat/src/steps/36-large/FrameReadout.tsx
apps/guide-stoat/src/steps/36-large/GridField.tsx
apps/guide-stoat/src/steps/36-large/HistoryPanel.tsx
apps/guide-stoat/src/steps/36-large/Inspector.css
apps/guide-stoat/src/steps/36-large/Inspector.tsx
apps/guide-stoat/src/steps/36-large/Panels.tsx
apps/guide-stoat/src/steps/36-large/SelectionList.tsx
apps/guide-stoat/src/steps/36-large/StencilPalette.tsx
apps/guide-stoat/src/steps/36-large/Stoat.css
apps/guide-stoat/src/steps/36-large/Stoat.tsx
apps/guide-stoat/src/steps/36-large/StylePanel.tsx
apps/guide-stoat/src/steps/36-large/TreePanel.tsx
apps/guide-stoat/src/steps/36-large/arrange.ts
apps/guide-stoat/src/steps/36-large/centers.ts
apps/guide-stoat/src/steps/36-large/clipboard.ts
apps/guide-stoat/src/steps/36-large/commands.ts
apps/guide-stoat/src/steps/36-large/connect.ts
apps/guide-stoat/src/steps/36-large/cursors.ts
apps/guide-stoat/src/steps/36-large/document.ts
apps/guide-stoat/src/steps/36-large/drawBox.ts
apps/guide-stoat/src/steps/36-large/edits.ts
apps/guide-stoat/src/steps/36-large/file.ts
apps/guide-stoat/src/steps/36-large/fonts.ts
apps/guide-stoat/src/steps/36-large/handle.ts
apps/guide-stoat/src/steps/36-large/icons.ts
apps/guide-stoat/src/steps/36-large/label.ts
apps/guide-stoat/src/steps/36-large/lane.ts
apps/guide-stoat/src/steps/36-large/large.ts
apps/guide-stoat/src/steps/36-large/link.ts
apps/guide-stoat/src/steps/36-large/menus.ts
apps/guide-stoat/src/steps/36-large/paint.ts
apps/guide-stoat/src/steps/36-large/prefs.ts
apps/guide-stoat/src/steps/36-large/preset.ts
apps/guide-stoat/src/steps/36-large/properties.ts
apps/guide-stoat/src/steps/36-large/rulers.ts
apps/guide-stoat/src/steps/36-large/shell.ts
apps/guide-stoat/src/steps/36-large/stencilDrop.ts
apps/guide-stoat/src/steps/36-large/stencilHandler.ts
apps/guide-stoat/src/steps/36-large/stencils.ts
apps/guide-stoat/src/steps/36-large/theme.ts
apps/guide-stoat/src/steps/36-large/toolbars.tsx
apps/guide-stoat/src/steps/36-large/tools.ts

<!-- done: 14 findings, files read: 46 -->
