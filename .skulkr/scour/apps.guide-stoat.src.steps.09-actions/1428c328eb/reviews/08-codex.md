## Canceling a color drag discards pre-existing redo history
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Add Box, undo it, then drag Start's color slider and press Escape. The first preview records a normal history entry and evicts the redoable Add Box. The cancellation undoes and drops the Color entry, leaving Add Box unavailable for redo even though the color edit was canceled.
- evidence: read
- severity: medium
- size: design
- cause: live preview writes directly to the main history
- confidence: sure

## Canceling a color drag can permanently evict the oldest undo entry
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Fill Stoat's 20-entry history, then drag Start's color slider and press Escape. The first preview pushes the oldest entry out. Undoing and dropping the canceled Color entry leaves only 19 undoable entries. Cancel should preserve the entry that was available before the drag.
- evidence: read
- severity: medium
- size: design
- cause: live preview consumes a slot in bounded history
- confidence: sure

## The sidebar overflows the chapter's frame at wider seam settings
- where: apps/guide-stoat/src/steps/09-actions/Stoat.css:24
- scenario: In the chapter's 832px embed, widen the sidebar to 480px. The 560px canvas and 480px sidebar already require 1040px before the seam and padding. Both flex items refuse to shrink, so accessing the right side of the panel requires horizontally scrolling the enclosing step instead of keeping the panels and seam within the app frame.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: design
- cause: fixed canvas and sidebar widths exceed the available inline size
- confidence: sure

## The first palette color cannot be selected directly from an off-palette fill
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:15 (boxColorOf)
- scenario: Run Recolor on the opening scene so Start receives Done's gradient. Focus Start's color slider and press Home to choose the first color. The thumb already has numeric value zero, so the Slider's keyboard handler suppresses the write and Start keeps the gradient. Choosing the first color should work without first changing to a second color.
- evidence: read
- severity: low
- size: function
- cause: off-palette state aliases a selectable detent
- confidence: sure

## Locking Start during a color drag leaves the canceled color applied
- where: apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx:48 (BoxColorSlider)
- scenario: Drag Start's color slider and use a second pointer to lock Start in Paint order before releasing the thumb. The Lock entry now tops history and the slider becomes disabled, which cancels its edit. The guard skips undoing the color, so Start retains an uncommitted preview. Cancel should discard the color change while preserving the lock.
- evidence: read
- severity: medium
- size: design
- cause: cancellation can only roll back the top history entry
- confidence: likely

## Files read

apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/BoxColorSlider.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts

<!-- done: 5 findings, files read: 12 -->
