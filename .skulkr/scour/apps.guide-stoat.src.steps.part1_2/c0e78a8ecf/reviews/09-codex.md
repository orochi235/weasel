## Canceling a color drag destroys existing redo history
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:36 (StartColor)
- scenario: Add a box, undo Add box, start dragging Start's color to another stop, then press Escape. The first color update pushes to the base history and retires Add box from redo. The cancel handler undoes Color and drops its redo entry, leaving Redo disabled. Canceling should restore the starting color and leave Add box redoable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: design
- cause: provisional slider writes retire the base redo stack
- confidence: sure

## Canceling a color drag evicts the oldest undo entry at the retention limit
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:36 (StartColor)
- scenario: Press Move group 20 times to fill history, drag Start's color to another stop, then press Escape. The first color update pushes entry 21 and evicts the oldest Move group. Cancel removes Color and leaves only 19 undo entries, so the first move can no longer be undone. A canceled drag should leave all 20 earlier entries usable.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/08-selection/StartColor.tsx
- size: design
- cause: history retention runs on provisional slider writes
- confidence: sure

## Canceling a color drag also undoes a later selection change
- where: apps/guide-stoat/src/steps/08-selection/StartColor.tsx:42 (StartColor)
- scenario: Select Start, drag its color to a new stop, then select Work from the list with the keyboard or a second touch while the drag is held. Selection adds no history entry, so on Escape the Color entry is still newest. The handler calls scene.undo(), which restores the entry's selectionBefore and selects Start again. Cancel should restore Start's fill and keep Work selected.
- evidence: read
- severity: low
- size: function
- cause: cancel uses history traversal that restores selection
- confidence: likely

## Consecutive edits with the same label can leave a standalone history list stale
- where: apps/guide-stoat/src/steps/07-history/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Use the standalone mount from apps/guide-stoat/src/steps/40-export/HistoryPanel.test.tsx and call addBox(scene) twice in separate acts. Both observer notifications set the same `push: Add box` string. React can bail out on the second state update, leaving the history list with one Add box row and the old current index until a different notification triggers a render. The two entries should appear as soon as they are pushed.
- evidence: read
- severity: low
- size: function
- cause: history list refresh depends on changes to the status string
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
<!-- done: 4 findings, files read: 10 -->
