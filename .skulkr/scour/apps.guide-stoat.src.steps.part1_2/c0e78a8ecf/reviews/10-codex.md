## Canceling a color drag discards existing undo or redo history
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:40 (StartColor); also apps/guide-stoat/src/steps/08-selection/StartColor.tsx:40
- scenario: Add a box, undo it, drag Start's color to a new stop, then press Escape. The fill comes back, but Add box is no longer redoable. With 20 applied entries, the same canceled drag instead evicts the oldest applied entry and leaves 19. Cancel should restore the original history as well as the fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/07-history/edits.ts, apps/guide-stoat/src/steps/08-selection/edits.ts
- size: design
- cause: live input pushes into the retained timeline before the gesture commits
- confidence: sure

## Dragging back to the outside-palette stop leaves the changed fill
- where: apps/guide-stoat/src/steps/07-history/StartColor.tsx:34 (StartColor); also apps/guide-stoat/src/steps/08-selection/StartColor.tsx:34
- scenario: Press Recolor on the initial scene so Start gets Done's gradient. Drag the thumb from its outside-palette stop to purple and back to its starting position, then release. The slider sends the starting value of -1, which the callback ignores, so Start stays purple. Returning to the starting stop should restore the gradient.
- evidence: read
- severity: medium
- fix: same files
- size: function
- cause: the visible starting stop has no write path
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

<!-- done: 2 findings, files read: 10 -->
