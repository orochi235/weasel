## Start’s color slider reports blue when Start has a gradient
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)
- scenario: Run Recolor in the opening scene. Start receives Done’s gradient and colorIndexOf returns -1. The slider displays and announces the first blue swatch even though Start has a different fill. A fill outside the palette needs its own displayed state.
- evidence: read
- severity: low
- size: function
- cause: unlisted fill clamped to first swatch
- confidence: sure

## The overview permits resizing below the main canvas’s minimum
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:284 (StoatEditor)
- scenario: Select Start and shrink it below 60 by 40 using the overview’s resize handles. The shared scene receives the smaller pose because the overview omits DRAG_OPTIONS, while the main canvas clamps the same resize.
- evidence: read
- severity: medium
- size: line
- cause: resize configuration supplied to one canvas only
- confidence: sure

## Sidebar width can clip the overview at its own allowed minimum
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:83 (StoatEditor sidebar limits)
- scenario: Drag the sidebar seam to 200 px. The overview canvas stays 240 px wide even before any panel padding, so part of its interactive surface is outside the pane and requires horizontal scrolling.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.css
- size: function
- cause: sidebar minimum below fixed overview width
- confidence: sure

## The color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:71 (setBoxColor)
- scenario: Lock Start in Paint order, then move Start’s color slider. The enabled slider calls scene.update, whose lock guard throws. A locked target should make the color control unavailable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: function
- cause: missing effective-lock check
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:165 (StoatEditor)
- scenario: Lock the boxes layer with slots still free, then press B or click Add box. The action passes its enabled predicate, but scene.add refuses the locked destination layer. The command should decline with a reason before it attempts the write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: eligibility checks capacity only
- confidence: sure

## Connection drags can snap to invisible boxes
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work or its group in Paint order, then drag a connection near Work’s former center. The render-order enumeration still includes Work and the drawn-bounds measurement supplies its center, so the overlay snaps to an invisible box that the release picker cannot hit. Hidden boxes should offer no center target.
- evidence: read
- severity: medium
- size: line
- cause: snap enumeration omits effective visibility test
- confidence: sure

## Opening a document leaves the previous document’s guides active
- where: apps/guide-stoat/src/steps/19-snapping/rulers.ts:12 (useRulers)
- scenario: Open a saved scene after placing a guide in the current scene. The load replaces the scene and clears its history, but the mounted guide store keeps the previous guide visible and active for snapping. Its add operation can no longer be undone. Session guides should reset when a different scene is loaded into the editor.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx, apps/guide-stoat/src/steps/19-snapping/commands.ts, apps/guide-stoat/src/steps/19-snapping/file.ts
- size: design
- cause: independent guide store survives in-place document replacement
- confidence: sure

## A modified click on a connection handle has no matching action
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)
- scenario: Hold Shift or Ctrl and click the connection handle without dragging. The exclusive handle owns the press and its drag accepts those modifiers, but the click absorber matches only unmodified clicks. The modified click is dropped through the warning path that the absorber exists to prevent.
- evidence: read
- severity: low
- size: line
- cause: modifier coverage differs between drag and click bindings
- confidence: sure

## History can show a step from the previous document
- where: apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Undo a recolor, then open a saved scene with an empty history. The history list changes to Start of history, but Last step still reports the previous document’s undo. In-place loading keeps the scene identity and clearing or restoring history does not emit a step to the observer.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx, apps/guide-stoat/src/steps/19-snapping/file.ts
- size: function
- cause: last-step state lacks a document-load reset
- confidence: sure

## Files read
apps/guide-stoat/src/steps/19-snapping/ActionButton.tsx
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/DispatchLog.tsx
apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx
apps/guide-stoat/src/steps/19-snapping/PageCaption.tsx
apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.css
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/TreePanel.tsx
apps/guide-stoat/src/steps/19-snapping/arrange.ts
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/commands.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/edits.ts
apps/guide-stoat/src/steps/19-snapping/file.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/menus.ts
apps/guide-stoat/src/steps/19-snapping/paint.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/19-snapping/tools.ts
<!-- done: 9 findings, files read: 22 -->
