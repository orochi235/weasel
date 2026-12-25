## Recolor submits edits for locked boxes
- where: apps/guide-stoat/src/steps/21-surfaces/edits.ts:48 (recolor)
- scenario: Lock Work or its parent group in Paint order and choose Recolor. The command remains available and sends a setData op for Work to the scene update path, which rejects locked writes. It should handle the lock before attempting the batch.
- evidence: read
- severity: medium
- size: function
- cause: the recolor operands ignore effective locks
- confidence: sure

## The Start color slider throws when the box is locked
- where: apps/guide-stoat/src/steps/21-surfaces/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order and operate its color slider. The callback calls scene.update and the lock guard throws. The slider should be unavailable and the edit should respect the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
- size: function
- cause: role-only guard on a direct edit
- confidence: sure

## Open accepts documents with incompatible node data
- where: apps/guide-stoat/src/steps/21-surfaces/file.ts:29 (openFromFile)
- scenario: Open a valid Weasel scene document produced by another app whose node data is null. The generic decoder checks the envelope and scene structure, then casts the payload to StoatData. Once loaded, Stoat's painters and box listing dereference data.role. Open should reject incompatible node data before replacing the current scene.
- evidence: read
- severity: medium
- size: function
- cause: generic decoding is treated as app schema validation
- confidence: sure

## Connection snapping targets hidden boxes
- where: apps/guide-stoat/src/steps/21-surfaces/centers.ts:16 (BOX_CENTERS.collect)
- scenario: Hide Work or its parent in Paint order, then drag Start's connection handle near Work's old center. The render-order enumeration still includes Work and drawnBox can still compute its bounds, so the overlay can snap to the invisible center even though the release picker cannot connect to it.
- evidence: read
- severity: medium
- size: line
- cause: candidate collection skips effective visibility
- confidence: sure

## Snapping can move a valid connection drop off its target
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:74 (connectAction)
- scenario: With rulers visible, place a guide just outside a box edge. Release a connection just inside that edge, near the guide and away from the box center. The overlay can snap to the guide outside the box and the commit checks only that snapped point, discarding a drop that was over a box.
- evidence: read
- severity: medium
- size: function
- cause: the snapped endpoint replaces the release point for target picking
- confidence: likely

## The overview bypasses the main canvas's resize minimum
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:292 (StoatEditor)
- scenario: Select Start and shrink it using the overview's resize handles. The overview edits the same scene but receives no DRAG_OPTIONS, so it does not enforce the 60-by-40 limit used by the main canvas.
- evidence: read
- severity: medium
- size: line
- cause: the shared editor's resize behavior is passed to only one canvas
- confidence: sure

## The Start slider announces blue for fills outside its palette
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:234 (StoatEditor)
- scenario: Paint Start using a custom color outside BOX_COLORS, or use Recolor to hand it the opening gradient. colorIndexOf returns -1 and both the thumb and its accessible value report the first blue swatch even though the box has a different fill.
- evidence: read
- severity: low
- size: function
- cause: an unmatched fill is presented as the first palette entry
- confidence: sure

## An allowed panel width clips the overview
- where: apps/guide-stoat/src/steps/21-surfaces/prefs.ts:9 (SIDE)
- scenario: Drag the panel seam to its supported 200 px minimum. The sidebar is then 200 px wide but the overview canvas is still 240 px wide before panel padding. Its right side requires horizontal scrolling and the whole-page overview no longer fits its panel.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx, apps/guide-stoat/src/steps/21-surfaces/Stoat.css
- size: function
- cause: the panel minimum and overview width are independent
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx:174 (StoatEditor)
- scenario: Lock the boxes layer before filling the four slots. The toolbar and B binding still offer Add box because a slot is free. Running it reaches scene.add, which throws on the locked destination layer. The action should refuse before attempting insertion.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/21-surfaces/edits.ts
- size: function
- cause: the action only checks row capacity
- confidence: sure

## Modified handle clicks are claimed without a matching action
- where: apps/guide-stoat/src/steps/21-surfaces/connect.ts:108 (connectContribution)
- scenario: Hold Ctrl and click a visible connection handle without dragging. The handle exclusively claims the press, but its click binding matches only unmodified clicks. This follows the dropped-input path that the grab action is meant to absorb.
- evidence: read
- severity: low
- size: line
- cause: the exclusive claim is wider than the click binding
- confidence: sure

## Files read

apps/guide-stoat/src/steps/21-surfaces/ActionButton.tsx
apps/guide-stoat/src/steps/21-surfaces/BoxInsert.tsx
apps/guide-stoat/src/steps/21-surfaces/DispatchLog.tsx
apps/guide-stoat/src/steps/21-surfaces/GridField.tsx
apps/guide-stoat/src/steps/21-surfaces/HistoryPanel.tsx
apps/guide-stoat/src/steps/21-surfaces/PageCaption.tsx
apps/guide-stoat/src/steps/21-surfaces/Preferences.tsx
apps/guide-stoat/src/steps/21-surfaces/SelectionList.tsx
apps/guide-stoat/src/steps/21-surfaces/Stoat.css
apps/guide-stoat/src/steps/21-surfaces/Stoat.tsx
apps/guide-stoat/src/steps/21-surfaces/TreePanel.tsx
apps/guide-stoat/src/steps/21-surfaces/arrange.ts
apps/guide-stoat/src/steps/21-surfaces/centers.ts
apps/guide-stoat/src/steps/21-surfaces/commands.ts
apps/guide-stoat/src/steps/21-surfaces/connect.ts
apps/guide-stoat/src/steps/21-surfaces/drawBox.ts
apps/guide-stoat/src/steps/21-surfaces/edits.ts
apps/guide-stoat/src/steps/21-surfaces/file.ts
apps/guide-stoat/src/steps/21-surfaces/handle.ts
apps/guide-stoat/src/steps/21-surfaces/menus.ts
apps/guide-stoat/src/steps/21-surfaces/paint.ts
apps/guide-stoat/src/steps/21-surfaces/prefs.ts
apps/guide-stoat/src/steps/21-surfaces/preset.ts
apps/guide-stoat/src/steps/21-surfaces/properties.ts
apps/guide-stoat/src/steps/21-surfaces/rulers.ts
apps/guide-stoat/src/steps/21-surfaces/tools.ts

<!-- done: 9 findings, files read: 26 -->
