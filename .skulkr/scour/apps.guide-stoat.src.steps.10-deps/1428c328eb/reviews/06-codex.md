## The color slider changes its scale while a drag is in progress
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:190 (StartColor)
- scenario: Recolor once so Start inherits Done's gradient, then drag Start's color slider. Its first palette preview changes the minimum from -1 to 0 while the pointer is still down, shifting the locations of the palette stops under the pointer. The rail should keep its starting scale through the edit.
- evidence: read
- severity: medium
- size: function
- cause: slider minimum derived from live preview fill
- confidence: sure

## A color drag can commit or roll back an unrelated scene command
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:174 (StartColor)
- scenario: Drag the color thumb with touch, then use a second input to activate Add box while the drag is still open. The active scene journal also captures the Add box batch. Releasing the slider merges the add into the Color entry, and cancelling the drag can undo the add. The color edit should affect only its own changes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/edits.ts
- size: design
- cause: scene-wide journal held open during a control gesture
- confidence: sure

## The sidebar seam moves opposite the input in RTL
- where: apps/guide-stoat/src/steps/10-deps/Stoat.tsx:244 (StoatBody)
- scenario: In a right-to-left document wide enough to resize the panels, the flex row places the sidebar on the left. Dragging its seam right shrinks the sidebar and moves the seam left because the handle always inverts the horizontal delta. ArrowRight has the same reversal. The seam should follow the physical direction of the input.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/10-deps/Stoat.css
- size: function
- cause: fixed resize inversion with direction-dependent flex order
- confidence: sure

## Painting the same color consumes history entries
- where: apps/guide-stoat/src/steps/10-deps/paint.ts:54 (paintAction)
- scenario: Select Start and click Paint twice with the same color. The second click still constructs a setData op and submits a Paint batch although the rendered fill is identical. Undo first steps through a visually unchanged state, and repeated clicks can evict actual edits from the 20-entry history.
- evidence: read
- severity: low
- size: function
- cause: no comparison with existing solid fill before building ops
- confidence: sure

## Files read

apps/guide-stoat/src/steps/10-deps/ActionButton.tsx
apps/guide-stoat/src/steps/10-deps/HistoryPanel.tsx
apps/guide-stoat/src/steps/10-deps/PageCaption.tsx
apps/guide-stoat/src/steps/10-deps/SelectionList.tsx
apps/guide-stoat/src/steps/10-deps/Stoat.css
apps/guide-stoat/src/steps/10-deps/Stoat.tsx
apps/guide-stoat/src/steps/10-deps/TreePanel.tsx
apps/guide-stoat/src/steps/10-deps/commands.ts
apps/guide-stoat/src/steps/10-deps/drawBox.ts
apps/guide-stoat/src/steps/10-deps/edits.ts
apps/guide-stoat/src/steps/10-deps/menus.ts
apps/guide-stoat/src/steps/10-deps/paint.ts
<!-- done: 4 findings, files read: 12 -->
