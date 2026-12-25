## A pending Open can replace a newer document
- where: apps/guide-stoat/src/steps/36-large/file.ts:35 (openFromFile)
- scenario: Select a large saved JSON file and choose New or Open large document while the file is still being read. The earlier Open can finish afterward and load its snapshot and history over the newer document. The latest replacement command should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/commands.ts, apps/guide-stoat/src/steps/36-large/file.ts
- size: function
- cause: asynchronous replacement has no freshness check
- confidence: sure

## Start's color slider stays active when Start is absent
- where: apps/guide-stoat/src/steps/36-large/toolbars.tsx:90 (HistoryBar)
- scenario: Open the built-in large document or delete Start in the initial document. The toolbar still presents an enabled blue slider. Changing its value does nothing because setBoxColor returns when Start is missing. The control should be unavailable.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/toolbars.tsx
- size: line
- cause: missing target shares the fallback for an unlisted paint
- confidence: sure

## Box insertion escapes the group the canvas has entered
- where: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx:31 (BoxInsert commit)
- scenario: Enter the opening group and draw a box inside it. The kit's insert action resolves the entered group for its preview, but the custom commit supplies only the point to insertSite, so the box becomes a sibling of the group on the page.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/BoxInsert.tsx
- size: function
- cause: custom commit drops the active insert container
- confidence: sure

## Hiding the rulers also removes existing guides and their snapping
- where: apps/guide-stoat/src/steps/36-large/Stoat.tsx:209 (StoatEditor)
- scenario: Show rulers, drag a guide onto the workspace, then turn off Show rulers. The guide disappears and drags stop snapping to it until the rulers are shown again. The editor ruler contract keeps the guides and their snap source active while the ruler strips are hidden.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/Stoat.tsx, apps/guide-stoat/src/steps/36-large/rulers.ts
- size: function
- cause: ruler visibility gates the whole guide preset
- confidence: sure

## A link reverses direction when its boxes partially overlap
- where: apps/guide-stoat/src/steps/36-large/link.ts:31 (endsOf)
- scenario: Connect two 120-wide boxes aligned on the same row and move the destination until its center is 90 units to the right of the source center. Both centers remain outside the other box, but the source exit is at x=60 and the destination entry is at x=30 relative to the source center. The link doubles back and its arrow points left instead of suppressing the segment between overlapping boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/36-large/link.ts
- size: function
- cause: endpoint clipping never checks whether the clipped segment is reversed
- confidence: sure

## A zero-width outline becomes the box's fill at low zoom
- where: apps/guide-stoat/src/steps/36-large/drawBox.ts:114 (BOX_PAINTER block rung)
- scenario: Set a box's stroke width to zero in the inspector, keep its stroke paint, and zoom out until the box is below 12 device pixels across. The full rendition has no visible outline, but the simplified rendition paints the whole box in the disabled outline's color.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/drawBox.ts
- size: line
- cause: simplified paint ignores stroke width
- confidence: sure

## A modified click on a connection handle has no handler

- where: apps/guide-stoat/src/steps/36-large/connect.ts:119 (connectContribution)
- scenario: Hold Shift and press and release on a box's connection handle without moving. The handle claims the pointer press, but the click has no matching binding because the grab action accepts only an unmodified click. The exclusive handle should absorb the click just as it does without Shift.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/36-large/connect.ts
- size: line
- cause: exclusive claim has broader modifier coverage than its click binding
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

<!-- done: 7 findings, files read: 46 -->
