## Canceling a color drag permanently trims undo or redo history
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:40 (StartColor), apps/guide-stoat/src/steps/08-selection/StartColor.tsx:40 (StartColor)
- scenario: Add a box and undo it, then move the color slider and cancel. The first preview retires the existing Add box redo entry. Cancel undoes the preview and drops its redo entry, leaving Add box no longer redoable. A preview at the 20-entry undo limit can likewise evict the oldest entry before cancel. A canceled drag should preserve the history available when it began.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: live previews push into the main history and cancellation only reverses the newest entry
- confidence: sure

## Color previews survive cancellation after a lock is recorded
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:40 (StartColor), apps/guide-stoat/src/steps/08-selection/StartColor.tsx:40 (StartColor)
- scenario: Hold a color drag after changing Start's fill and use a second touch to lock the boxes layer in Paint order. The lock becomes the newest entry and disables the slider, which cancels its active edit. The cancel handler refuses to roll back the earlier Color entry, so Start stays recolored under the lock. Canceling should restore the pre-drag fill while preserving the lock.
- evidence: read
- severity: low
- size: design
- cause: rollback only handles a preview at the top of the undo stack
- confidence: likely

## Repeated Move group clicks can leave the group permanently out of view in the Ops demo
- where: apps/guide-stoat/src/steps/06-ops/edits.ts:90 (moveGroup)
- scenario: Press Move group 25 times. Its top moves from y=30 to y=1030, beyond the scene the demo can show even at its minimum zoom. The button still moves it farther down, and this chapter has no Undo or move-up control. The user should be able to keep the group in reach or bring it back without reloading the demo.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/06-ops/Stoat.tsx
- size: design
- cause: unbounded translation in a demo with bounded navigation and no reverse motion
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

<!-- done: 3 findings, files read: 10 -->
