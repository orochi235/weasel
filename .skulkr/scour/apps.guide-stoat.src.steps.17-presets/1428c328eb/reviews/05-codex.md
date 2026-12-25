## The Start color slider throws when Start is locked
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order, then move the Start color slider. It stays interactive and calls scene.update, whose lock guard throws. The slider should be disabled and the handler should respect the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: unchecked node lock
- confidence: sure

## The slider reports blue when Start has a gradient or another off-palette fill
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:199 (StoatEditor)
- scenario: Recolor the opening scene until Start receives Done's gradient. The slider says Start is blue and places the thumb at the blue stop, where pressing Left does nothing, even though Start is still gradient-filled. The control should distinguish a custom fill from an actual blue selection and allow choosing blue directly.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown color index is coerced to a real color
- confidence: sure

## Canceling a color drag discards the redo branch
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)
- scenario: Undo an edit to leave a redo branch, drag Start's color slider to another swatch, then press Escape. The live callback has already discarded redo. Even if Slider sends the original thumb back to onInput, that write cannot restore the redo branch. Cancel should preserve the original history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts
- size: function
- cause: live drag updates commit to the scene before release
- confidence: sure

## Activating a hidden or locked box row clears the current selection
- where: apps/guide-stoat/src/steps/17-presets/SelectionList.tsx:40 (SelectionList)
- scenario: Select Start, hide Work in Paint order, then click Work's row without modifiers. The click policy replaces the selection with Work and the scene filters Work out, clearing Start. Hidden and locked rows should decline activation and expose their disabled state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing selectability check before replacement
- confidence: sure

## Add box throws when the boxes layer is locked
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)
- scenario: Lock the boxes layer with free row slots remaining, then click Add box or press B. The action is enabled and addBox calls scene.add on the locked layer, which throws. Add box should decline with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts
- size: function
- cause: action eligibility checks capacity only
- confidence: sure

## A locked box makes Recolor throw and roll back the entire edit
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:49 (recolor)
- scenario: Lock Work while leaving Start and Done unlocked, then choose Edit > Recolor. The operation includes Work, so its data write throws and the batch rolls back. The command should handle locked participants before applying the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/commands.ts
- size: function
- cause: rotation includes boxes the scene refuses to update
- confidence: sure

## Drawing a box on the locked boxes layer throws at release
- where: apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx:17 (BoxInsert)
- scenario: Lock the boxes layer, switch to the Box tool and drag on the page. The custom insert dep sends its insert ops to scene.add through the commit adapter, which throws on the locked layer. The dep should refuse the insertion cleanly, including if the layer becomes locked during the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom commit omits a destination lock check
- confidence: sure

## Resizing a box leaves its label at the original size and alignment
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:89 (label)
- scenario: Resize Start from its bottom-right corner from 120 × 80 to its 60 × 40 minimum. Only the box is a resize target, and the label still centers itself in its original 120 × 80 pose. The text ends up near the new bottom-right corner instead of following the box's center.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts, apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx, apps/guide-stoat/src/steps/17-presets/drawBox.ts
- size: design
- cause: label bounds are initialized from the box and never derived from its current size
- confidence: sure

## Deleting Start leaves an interactive color slider with no target
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:196 (StoatEditor)
- scenario: Delete Start and use the Start color slider. It still advertises a blue value and offers keyboard and pointer adjustments, but setBoxColor silently returns because Start is gone. The control should be disabled until its target is restored.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider availability ignores whether its target exists
- confidence: sure

## Files read

apps/guide-stoat/src/steps/17-presets/ActionButton.tsx
apps/guide-stoat/src/steps/17-presets/BoxInsert.tsx
apps/guide-stoat/src/steps/17-presets/DispatchLog.tsx
apps/guide-stoat/src/steps/17-presets/HistoryPanel.tsx
apps/guide-stoat/src/steps/17-presets/PageCaption.tsx
apps/guide-stoat/src/steps/17-presets/SelectionList.tsx
apps/guide-stoat/src/steps/17-presets/Stoat.css
apps/guide-stoat/src/steps/17-presets/Stoat.tsx
apps/guide-stoat/src/steps/17-presets/TreePanel.tsx
apps/guide-stoat/src/steps/17-presets/arrange.ts
apps/guide-stoat/src/steps/17-presets/commands.ts
apps/guide-stoat/src/steps/17-presets/drawBox.ts
apps/guide-stoat/src/steps/17-presets/edits.ts
apps/guide-stoat/src/steps/17-presets/file.ts
apps/guide-stoat/src/steps/17-presets/menus.ts
apps/guide-stoat/src/steps/17-presets/paint.ts
apps/guide-stoat/src/steps/17-presets/preset.ts
apps/guide-stoat/src/steps/17-presets/tools.ts

<!-- done: 9 findings, files read: 18 -->
