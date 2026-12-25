## Start's color slider reports blue for fills it cannot represent
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)
- scenario: Use Recolor on the opening scene. Start receives Done's gradient, and the slider moves to its blue stop and announces the blue hex value even though Start is visibly orange. The control should expose that the current fill has no matching stop.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unmatched fill coerced to first palette entry
- confidence: sure

## Start's color slider remains enabled after Start is deleted
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:196 (StoatEditor)
- scenario: Select Start and delete it, then adjust Start's color. The slider still offers all its stops but setBoxColor returns without writing anything. The control should be unavailable while it has no target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## Locking Start leaves its color slider able to call a throwing mutator
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:68 (setBoxColor)
- scenario: Lock Start in Paint order or lock the entire boxes layer, then move Start's color slider. The slider still submits the edit and scene.update refuses the locked node by throwing. The slider should be unavailable and the write should respect the lock.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.tsx
- size: function
- cause: color control and handler omit the effective lock check
- confidence: sure

## Canceling a color drag can leave an undo entry and merge it with the next drag
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:200 (StoatEditor)
- scenario: Recolor so Start has a gradient, drag its color thumb, then press Escape. The input callback has already committed a color, and a rollback to the thumb's starting value can only write the palette's blue, not the original gradient. Cancellation also never runs the onChange that seals the coalescing key, so a subsequent drag can share the canceled drag's entry. Escape should restore the original fill and history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/edits.ts
- size: function
- cause: transient slider inputs write directly to history
- confidence: sure

## A slower first Open can replace a document chosen later
- where: apps/guide-stoat/src/steps/17-presets/file.ts:24 (openFromFile)
- scenario: Choose a file whose read is slow, then open a second, smaller file while the first read is pending. The picker releases as soon as the file is chosen, so both reads can proceed. If the second resolves first, it loads successfully and the first then overwrites the scene, history, and status. The latest chosen file should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/commands.ts
- size: function
- cause: no latest-open guard around asynchronous reads
- confidence: sure

## The sidebar can be resized narrower than its fixed overview canvas
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:72 (SIDE)
- scenario: Drag the sidebar seam to the 200 px minimum or reach it with arrow keys. The fixed 240 px overview, before panel padding, no longer fits. Its right edge requires horizontal scrolling inside the sidebar, so the overview stops showing the whole page at once. The overview should fit at supported sidebar widths.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/17-presets/Stoat.css
- size: line
- cause: minimum sidebar width is smaller than its fixed canvas
- confidence: sure

## Add box remains enabled when its target layer is locked
- where: apps/guide-stoat/src/steps/17-presets/Stoat.tsx:142 (StoatEditor)
- scenario: Lock the boxes layer in Paint order while the extra row has an empty slot. Add box still appears enabled, and clicking it or pressing B attempts scene.add on a locked layer, which throws. The action should refuse with a lock reason before calling the mutator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: action checks capacity only
- confidence: sure

## Recolor submits writes to locked boxes
- where: apps/guide-stoat/src/steps/17-presets/edits.ts:48 (recolor)
- scenario: Lock Work using Paint order, then choose Edit → Recolor. Work remains in the paint-order walk, so the command submits a data op for it and the default adapter's scene.update refuses the write. A locked box should cause an explicit refusal or be excluded from the operation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/17-presets/commands.ts
- size: function
- cause: global recolor builds ops without checking effective locks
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

<!-- done: 8 findings, files read: 18 -->
