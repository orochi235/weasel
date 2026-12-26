## Canceling a color drag permanently deletes preexisting history
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:36 (StartColor), apps/guide-stoat/src/steps/08-selection/StartColor.tsx:36 (StartColor)
- scenario: Add a box, undo it, move Start's slider to another color, then cancel the drag. Start's fill returns, but Redo can no longer restore the box. With 20 applied entries before the drag, the same sequence also permanently evicts the oldest entry. Canceling the gesture should preserve the history available before it began.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: live preview pushes onto the bounded parent history before commit
- confidence: sure

## Locking Start during a drag keeps a color preview the slider canceled
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:41 (StartColor), apps/guide-stoat/src/steps/08-selection/StartColor.tsx:41 (StartColor)
- scenario: Drag Start's slider to another color and use a second touch to lock Start or its layer in Paint order. The Lock entry becomes the newest and the disabled slider cancels its drag. The callback skips rollback, so Start stays locked with the uncommitted color and the Color entry remains. The lock should keep the fill that existed before the canceled drag.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: rollback requires the preview to remain at the top of the global undo stack
- confidence: likely

## Returning to the outside-palette stop fails to preview the original fill
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:34 (StartColor), apps/guide-stoat/src/steps/08-selection/StartColor.tsx:34 (StartColor)
- scenario: Click Recolor to give Start the gradient, drag from the outside-palette stop to a solid color, then move back to the original stop without releasing. Start keeps the last solid color and the controlled thumb stays on that color while held. The original gradient and its stop should be shown as soon as the pointer returns there.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: function
- cause: the input handler discards the original-fill sentinel
- confidence: sure

## Canceling a sidebar resize can overwrite the preferred width
- where: apps/guide-stoat/src/steps/07-history/Stoat.tsx:149 (StoatEditor), apps/guide-stoat/src/steps/08-selection/Stoat.tsx:161 (StoatEditor)
- scenario: Open Stoat wide enough for its default 260px sidebar, narrow the window until the sidebar is capped at about 230px, drag it narrower, and press Escape. The handle restores the displayed 230px by calling setSide, overwriting the saved 260px. On widening the window again, the sidebar stays at 230px, even though the resize was canceled.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag previews and rollback both overwrite the preferred width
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
