## Drawing a box ignores the group the user entered
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box inside it with the Box tool. The custom insert resolves placement using only the press point, so the box becomes a sibling of the group on the page. Moving the group later leaves the new box behind. The insert should honor the entered container as the standard insert site does.
- evidence: read
- severity: medium
- size: function
- cause: insert site omits the active container
- confidence: sure

## The Start color slider remains interactive when Start is absent
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)
- scenario: Open the built-in large document or delete Start. The slider announces the first palette color and accepts arrow keys, but its write targets the missing Start node and does nothing. The control should be unavailable while its target is absent.
- evidence: read
- severity: medium
- size: line
- cause: missing target and unknown color share the first palette index
- confidence: sure

## The Start color slider reports blue for a gradient
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:102 (HistoryBar)
- scenario: Run Recolor twice in the opening document to rotate Done's gradient through Later to Start. The slider announces the first preset color even though Start has a gradient and no preset matches.
- evidence: read
- severity: low
- size: function
- cause: unmatched paint forced to the first preset
- confidence: sure

## Add box offers an edit that throws when the lane is locked
- where: apps/guide-stoat/src/steps/36-large/edits.ts:35 (canAddBox)
- scenario: Lock the empty Lane in Paint order and press B or click Add box. The slot check enables the action, then the scene refuses scene.add under the locked parent by throwing. The action should refuse with a reason before starting the edit.
- evidence: read
- severity: medium
- size: line
- cause: destination lock omitted from availability
- confidence: sure

## A locked box prevents Recolor from recoloring the rest
- where: apps/guide-stoat/src/steps/36-large/edits.ts:60 (recolor)
- scenario: Lock Work in Paint order and run Edit → Recolor. The command still offers the edit and includes Work in the batch. Its setData reaches scene.update, which refuses the locked node, so the batch cannot recolor the unlocked boxes. Recolor should either operate on eligible boxes or decline with a reason.
- evidence: read
- severity: medium
- size: function
- cause: recolor includes locked nodes
- confidence: sure

## The Start color slider tries to write through a node lock
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:103 (HistoryBar)
- scenario: Lock Start in Paint order and then move the color slider. The input handler reaches scene.update on the locked node and throws. The slider should be disabled for an effectively locked Start.
- evidence: read
- severity: medium
- size: line
- cause: slider bypasses edit availability
- confidence: sure

## Overlapping boxes can reverse the link arrow
- where: apps/guide-stoat/src/steps/36-large/link.ts:34 (endsOf)
- scenario: Connect two 120-wide boxes on the same horizontal line and move the second until its center is 100 units to the right of the first. The source exit is 60 units right of the first center and the target entry is 40 units right of it, so the arrow points left through the overlap. There is no exposed segment between the boxes in that state.
- evidence: read
- severity: medium
- size: function
- cause: separate edge tests accept crossed endpoints
- confidence: sure

## An older file read can replace a newer document
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Choose a large Stoat JSON file and invoke New or Open large document while its asynchronous read is pending. When the earlier read finishes, it loads its snapshot and history into the same scene, replacing the document from the later command. Two file reads can also finish in reverse order.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts
- size: function
- cause: no generation check before committing asynchronous open
- confidence: sure

## Modifier drags claimed by a handle can end as unhandled clicks
- where: apps/guide-stoat/src/steps/36-large/connect.ts:120 (connectContribution)
- scenario: Shift-click the selected box's connection handle without crossing the drag threshold. The exclusive handle claims the press, but the grab action only binds the unmodified click, so the claimed click has no matching handler and can emit the warning that the grab action was added to prevent.
- evidence: read
- severity: low
- size: line
- cause: grab binding omits modifier variants
- confidence: sure

## Overview resize bypasses Stoat's minimum dimensions
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:318 (StoatEditor)
- scenario: Resize Start below 60 by 40 using its handles in the overview. The overview shares the editable scene and selection, but only the main canvas receives the clamp behavior, so the two canvases enforce different limits on the same box.
- evidence: read
- severity: medium
- size: line
- cause: resize options passed only to the main canvas
- confidence: sure

## Resizing a box leaves its label at the original center and wrap width
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:50 (BoxInsert)
- scenario: Draw a labeled box and drag its right resize handle to double its width. The box's pose changes, while its text child still measures and centers text in the width captured at insertion. Shrinking the box can put the label outside the new outline. The label should fill the current box throughout resize.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/document.ts, apps/guide-stoat/src/steps/36-large/edits.ts
- size: design
- cause: independent fixed label dimensions
- confidence: sure

## The Boxes list treats locked and hidden rows as selection targets
- where: apps/guide-stoat/src/steps/36-large/SelectionList.tsx:76 (SelectionList)
- scenario: Lock Work, select Start, then click Work in the Boxes tab. The list presents Work as an ordinary actionable row and sends a replace-selection request. The scene drops Work because it is locked, so the click silently clears Start. The row should indicate that it cannot be selected and leave the existing selection intact.
- evidence: read
- severity: medium
- size: function
- cause: list activation bypasses scene eligibility before replacing selection
- confidence: sure

## Two stencil carries overwrite and clear each other's ghost
- where: apps/guide-stoat/src/steps/36-large/StencilPalette.tsx:84 (StencilPalette)
- scenario: On a touchscreen, start dragging Note with one finger and Risk with another. Both touch presses qualify, and both sessions write one ghost slot. Lifting or cancelling either finger clears the ghost while the other carry is still active.
- evidence: read
- severity: low
- size: function
- cause: multiple live carries share one unowned ghost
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

<!-- done: 13 findings, files read: 46 -->
