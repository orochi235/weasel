## Start's color slider displays blue for a gradient
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:197 (StoatEditor)
- scenario: Recolor the opening scene once. Start receives Done's gradient, but the slider shows and announces the first blue swatch. The control should indicate that the current fill is outside its palette.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unknown color index coerced to zero
- confidence: sure

## Open accepts documents whose node data crashes the editor
- where: apps/guide-stoat/src/steps/18-picking/file.ts:29 (openFromFile)
- scenario: Open a Weasel scene document with valid rect poses and null node data, such as one encoded from a scene whose marks have no application payload. The generic decoder validates the envelope and scene structure without validating StoatData. The scene is replaced, then readers such as listedOf and the box painter access data.role and throw. Open should reject incompatible payloads before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked application payload at the file boundary
- confidence: sure

## Add box attempts to insert into a locked layer
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:140 (StoatEditor)
- scenario: Lock the boxes layer with a free slot, then press B or click Add box. The action still reports enabled and calls scene.add on the locked layer, which throws. It should be disabled with a lock reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: availability checks only row capacity
- confidence: sure

## Recolor fails for all boxes when one box is locked
- where: apps/guide-stoat/src/steps/18-picking/edits.ts:49 (recolor)
- scenario: Lock Work in Paint order, then choose Recolor. The command still offers to rotate fills and submits a write to Work, so the batch throws and rolls back. It should refuse up front or rotate only editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/commands.ts
- size: function
- cause: recolor includes locked nodes
- confidence: sure

## Start's color slider stays editable when Start is locked or deleted
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)
- scenario: Lock Start or its layer and interact with the slider. The control calls setBoxColor, which reaches scene.update and throws. If Start was deleted, the same control remains interactive and silently drops writes. It should refuse input when its target cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: function
- cause: slider availability ignores its target
- confidence: sure

## Canceling a color drag can replace the original fill and merge into the next edit
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:198 (StoatEditor)
- scenario: Recolor so Start has a gradient, start moving the color slider, then press Escape. The slider rolls back by sending its initial displayed index to onInput, which writes blue in place of the original gradient. Cancellation also bypasses the history seal in onChange, so another edit can fold into the canceled drag. Cancel should restore the actual starting fill and discard the drag's history.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/edits.ts
- size: design
- cause: live history writes use the displayed index for rollback
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/18-picking/drawBox.ts:81 (LABEL_PAINTER.paint)
- scenario: Resize Start from its right edge. The editor resizes the box frame while preserving the world position of its contents, and the painter centers the text in the label's own unchanged bounds. The label stays at the old center instead of following the resized box and can end up outside a shrunken box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx, apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx, apps/guide-stoat/src/steps/18-picking/edits.ts
- size: design
- cause: independent label pose under a resizable frame
- confidence: sure

## The overview can resize boxes below the main canvas's minimum
- where: apps/guide-stoat/src/steps/18-picking/Stoat.tsx:253 (StoatEditor)
- scenario: Use the select tool to shrink Start in the overview. It runs the same editing features on the same scene but omits DRAG_OPTIONS, so it can commit dimensions that the main canvas's 60-by-40 constraint would refuse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize options supplied to only one canvas
- confidence: sure

## A narrow frame can push the panels past the right edge
- where: apps/guide-stoat/src/steps/18-picking/Stoat.css:49 (.stoat-body)
- scenario: Use the demo in a narrow frame or grow the sidebar to 480 px in a frame narrower than the combined sidebar, seam and 560 px canvas. The canvas column has a fixed-content minimum and the sidebar cannot shrink, so the panels extend outside the supplied frame. The body has no horizontal scrolling of its own to keep the panels reachable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed-width children in an unconstrained horizontal row
- confidence: sure

## A connection can commit with a source from the previous document
- where: apps/guide-stoat/src/steps/18-picking/connect.ts:65 (connectAction onEnd)
- scenario: Choose a saved file that lacks Start and begin dragging Start's handle before the file read completes. Connect opens no scene journal, so Open can replace the scene while the drag runs. Drop on a box in the new document and the action writes a link from the absent Start id and its old coordinates. It should cancel when the source no longer belongs to the current document.
- evidence: read
- severity: low
- fix:
- size: function
- cause: source identity captured at press and never revalidated
- confidence: likely

## The history panel can retain the previous document's last step
- where: apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx:16 (HistoryPanel)
- scenario: Undo an edit and then open a different document. Open replaces the state on the same Scene object, so the history observer effect is retained and its last undo message can remain below the new document's history. The status should reset when a document is replaced.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/Stoat.tsx
- size: function
- cause: step status keyed to scene object lifetime
- confidence: likely

## Files read

apps/guide-stoat/src/steps/18-picking/ActionButton.tsx
apps/guide-stoat/src/steps/18-picking/BoxInsert.tsx
apps/guide-stoat/src/steps/18-picking/DispatchLog.tsx
apps/guide-stoat/src/steps/18-picking/HistoryPanel.tsx
apps/guide-stoat/src/steps/18-picking/PageCaption.tsx
apps/guide-stoat/src/steps/18-picking/SelectionList.tsx
apps/guide-stoat/src/steps/18-picking/Stoat.css
apps/guide-stoat/src/steps/18-picking/Stoat.tsx
apps/guide-stoat/src/steps/18-picking/TreePanel.tsx
apps/guide-stoat/src/steps/18-picking/arrange.ts
apps/guide-stoat/src/steps/18-picking/commands.ts
apps/guide-stoat/src/steps/18-picking/connect.ts
apps/guide-stoat/src/steps/18-picking/drawBox.ts
apps/guide-stoat/src/steps/18-picking/edits.ts
apps/guide-stoat/src/steps/18-picking/file.ts
apps/guide-stoat/src/steps/18-picking/handle.ts
apps/guide-stoat/src/steps/18-picking/menus.ts
apps/guide-stoat/src/steps/18-picking/paint.ts
apps/guide-stoat/src/steps/18-picking/preset.ts
apps/guide-stoat/src/steps/18-picking/tools.ts

<!-- done: 11 findings, files read: 20 -->
