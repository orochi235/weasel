## Canceling a Start color drag leaves the canceled color available through Redo
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:44 (StartColor)
- scenario: Drag Start from blue to purple and cancel the pointer edit. The handler undoes the Color entry, so Redo can apply purple even though the drag was canceled. If redoable edits existed before the drag, its first preview also replaces that redo branch. Cancellation should preserve the prior history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: design
- cause: preview writes committed history and cancel uses undo
- confidence: sure

## The page caption floats in the workspace after the page corner leaves the canvas
- where: apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx:10 (PageCaption)
- scenario: Pan the page left until its left edge is a few pixels outside the canvas. The translated label extends into the stage and stays partly visible although its anchor has left. The stage clips the glyphs at its own boundary and never checks the anchor.
- evidence: read
- severity: low
- size: function
- cause: clipping the caption's bounds instead of checking its anchor
- confidence: sure

## The first palette color cannot be picked directly after Recolor gives Start a gradient
- where: apps/guide-stoat/src/steps/13-bindings/StartColor.tsx:31 (StartColor)
- scenario: Run Recolor on the starting scene so Start gets Done's gradient, then click the first palette stop. The thumb already represents that stop numerically, so Slider suppresses the same-value edit and Start keeps the gradient. Picking blue requires first picking a different color.
- evidence: read
- severity: low
- size: function
- cause: out-of-palette state shares the first stop's value
- confidence: sure

## An older Open can overwrite the document loaded by a newer Open
- where: apps/guide-stoat/src/steps/13-bindings/commands.ts:53 (commandsOf)
- scenario: Pick a saved file whose text read is slow, then pick a second file whose read finishes first. The second scene opens, and the earlier request subsequently replaces the scene, its history, and the status. The latest Open should determine which file is installed.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/file.ts
- size: function
- cause: concurrent asynchronous loads commit without request ordering
- confidence: sure

## Files read
apps/guide-stoat/src/steps/13-bindings/ActionButton.tsx
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx
apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx
apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx
apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
apps/guide-stoat/src/steps/13-bindings/StartColor.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/TreePanel.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/drawBox.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/13-bindings/menus.ts
apps/guide-stoat/src/steps/13-bindings/paint.ts
<!-- done: 4 findings, files read: 16 -->
