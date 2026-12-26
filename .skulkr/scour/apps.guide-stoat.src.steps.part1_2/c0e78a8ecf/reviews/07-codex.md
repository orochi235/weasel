## Canceling a color drag can evict the oldest undo entry
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:36 (StartColor)
- scenario: Make 20 edits, move the color thumb to another color, then press Escape. The original color comes back but only 19 of the previous edits remain undoable. A canceled edit should leave the previous undo depth intact.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/StartColor.tsx, apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: design
- cause: The first preview records a normal entry and triggers the retention limit. Cancel only undoes that entry and drops its redo.
- confidence: sure

## Canceling a color drag after Undo loses the previous redo path
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:43 (StartColor)
- scenario: Add a box, undo it, move the color thumb to another color, then press Escape. The color returns but Redo can no longer bring the box back. Canceling the drag should preserve the redo that was available when it began.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/StartColor.tsx, apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: design
- cause: The preview pushes over the active redo path before the gesture commits.
- confidence: sure

## The slider keeps the preview color when dragged back onto the outside-palette stop
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:34 (StartColor)
- scenario: Recolor once to give Start the gradient. Drag from the leftmost stop to orange, then back into the leftmost stop's range before releasing. While the pointer is on that stop, Start stays orange and the controlled thumb stays on orange. Releasing there takes the edit back, so the gradient only reappears after release. The preview should track the stop while dragging.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/07-history/StartColor.tsx, apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: function
- cause: The gesture preserves the negative stop in its scale but discards input at that stop.
- confidence: sure

## Locking Start during a color drag commits the canceled preview
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:41 (StartColor)
- scenario: Focus Start's lock control in Paint order, then drag the color thumb and activate the lock during the drag with another pointer. The lock records a new history entry and disables the slider. Slider cancels its edit on disable, but the preview color remains applied and its Color entry remains in history. Locking should preserve the lock and take back the canceled color preview.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/StartColor.tsx, apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: design
- cause: Cancellation can only reverse the newest undo entry, and the lock has already become the newest.
- confidence: likely

## Repeated Move group can put Work and Done beyond both the viewport and retained undo history
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:140 (StoatEditor)
- scenario: Press Move group 40 times. Work and Done start at world y=40 and move down 40 units each time. Even after undoing all 20 retained moves, their top is at y=840. The maximum visible bottom is y=790 at 25% zoom with the 320-pixel canvas centered on the pan bounds, so the user cannot view the boxes or undo far enough to retrieve them. The move and view limits should keep the boxes reachable.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/07-history/Stoat.tsx, apps/guide-stoat/src/steps/08-selection/Stoat.tsx
- size: function
- cause: Move group has no positional limit and the viewport bounds are fixed.
- confidence: sure

## The last-step readout carries over when the history panel receives a different scene
- where: apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: In a mounted ReplayApp, perform an edit in the first scene, then supply a new scene through its scene prop. The panel shows the new scene's entries alongside the old scene's last edit until the new scene produces a history event. The fresh scene's readout should start at none.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx
- size: line
- cause: The observer changes scenes but the state holding its last report survives.
- confidence: sure

## Files read

apps/guide-stoat/src/steps/06-ops/edits.ts
apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx
apps/guide-stoat/src/steps/07-history/StartColor.tsx
apps/guide-stoat/src/steps/07-history/Stoat.css
apps/guide-stoat/src/steps/07-history/Stoat.tsx
apps/guide-stoat/src/steps/07-history/edits.ts
apps/guide-stoat/src/steps/08-selection/SelectionList.tsx
apps/guide-stoat/src/steps/08-selection/StartColor.tsx
apps/guide-stoat/src/steps/08-selection/Stoat.css
apps/guide-stoat/src/steps/08-selection/Stoat.tsx

<!-- done: 6 findings, files read: 10 -->
