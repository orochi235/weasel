## The Start color slider reports blue when the box has a different fill or is gone
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:235 (StoatEditor)
- scenario: Give Start a gradient through Style or delete Start. The slider still displays and announces the first palette color. Selecting that stop from this state can be a no-op because it is already the slider's value. The control should reflect an unmatched fill and be unavailable when Start is absent.
- evidence: read
- severity: medium
- size: function
- cause: missing and unmatched fills collapsed into the first palette stop
- confidence: sure

## The 100% zoom command jumps back to the world origin
- where: apps/guide-stoat/src/steps/28-menus/commands.ts:76 (commandsOf)
- scenario: Navigate to page 2 and choose 100%. The view resets both its scale and its origin so page 2 disappears from view. The zoom command should set actual size around the current view's center.
- evidence: read
- severity: medium
- size: line
- cause: home view used as an absolute zoom
- confidence: sure

## Add box remains enabled when the lane is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)
- scenario: Lock the Lane row in Paint order while the lane has a free slot, then press B or click Add box. The slot check enables the action and scene.add throws on insertion under a locked parent. The action should refuse with a lock reason.
- evidence: read
- severity: medium
- size: line
- cause: availability checks capacity alone
- confidence: sure

## Recolor aborts the entire rotation when one box is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:61 (recolor)
- scenario: Lock the Work box in Paint order and choose Edit > Recolor. The action still offers an edit that includes Work, and the scene rejects the batch, preventing even Start and Later from changing. The command should rotate editable boxes or refuse before starting.
- evidence: read
- severity: medium
- size: function
- cause: recolor operands bypass lock eligibility
- confidence: sure

## The Start color slider attempts writes to a locked box
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:236 (StoatEditor)
- scenario: Lock Start using Paint order, then move the Start color slider. The enabled slider calls setBoxColor and scene.update rejects the locked edit. The slider should refuse input for a locked Start.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/edits.ts
- size: line
- cause: slider writes bypass lock eligibility
- confidence: sure

## Add page remains enabled with a locked page run
- where: apps/guide-stoat/src/steps/28-menus/commands.ts:86 (commandsOf)
- scenario: Lock the page-run node in Paint order and invoke Add page from the toolbar. The action has no enabled check and the page edit tries to add a child under the locked run, so it fails. Both command surfaces should refuse it while the run is locked.
- evidence: read
- severity: medium
- size: function
- cause: page command omits insertion eligibility
- confidence: sure

## Hiding a page leaves its paper and caption visible
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:111 (StoatEditor)
- scenario: Turn off page 2's visibility in Paint order. Its content disappears, while the paper in both canvases and the caption in the main canvas still draw from the full placed-page array. The visibility control should also hide the page's own visuals.
- evidence: read
- severity: medium
- size: function
- cause: page visuals are built from layout without effective visibility
- confidence: sure

## The overview is clipped at an allowed sidebar width
- where: apps/guide-stoat/src/steps/28-menus/Stoat.css:63 (.stoat-side)
- scenario: Resize Panels to the supported 200px minimum. The 240px Overview canvas still fits the page run to its full width, while SidebarPanel clips its overflowing contents. The right edge of the supposedly fitted overview is inaccessible.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx, apps/guide-stoat/src/steps/28-menus/prefs.ts
- size: function
- cause: fixed overview width exceeds the supported sidebar minimum
- confidence: sure

## Opening another document leaves the previous document's last history step on screen
- where: apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Undo a Recolor and then open a file saved with empty history. The panel shows Start of history alongside the previous document's Last step: undo: Recolor. The readout should reset when history is replaced.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx, apps/guide-stoat/src/steps/28-menus/file.ts
- size: function
- cause: the readout retains local state across in-place scene loads
- confidence: sure

## Stencil insertion still attempts to write to the locked boxes layer
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:40 (BoxInsert)
- scenario: Lock the boxes layer in Paint order and click Note in the stencil palette. The content handler calls the custom insert dep directly, and the batch tries to insert on the locked boxes layer. It should decline cleanly before applying the batch.
- evidence: read
- severity: medium
- size: line
- cause: hard-coded insertion layer is never checked for lock
- confidence: sure

## A mixed selection gets different context commands depending on which member is clicked
- where: apps/guide-stoat/src/steps/28-menus/menus.ts:29 (CONTEXT_MENUS)
- scenario: Select Start and Lane together and open the context menu over each in turn. Paint appears over Start and disappears over Lane even though the operands are identical. The menu described for a mixed selection should be chosen consistently.
- evidence: read
- severity: low
- size: design
- cause: the hit member's role stands in for the selection's composition
- confidence: likely

## Files read
apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/tools.ts
<!-- done: 11 findings, files read: 40 -->
