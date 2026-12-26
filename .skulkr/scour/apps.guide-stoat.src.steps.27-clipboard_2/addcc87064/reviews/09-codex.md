## A partial toolbar paste reports the same omissions twice
- where: apps/guide-stoat/src/steps/27-clipboard/clipboard.ts:45 (useStoatClipboard)
- scenario: Copy a box and a link without copying the link's other endpoint, then use the Paste button. Both the pre-commit omission callback and the successful post-commit callback report the same omitted link. The hook promises one report per paste and describes the omission callback as the path for a paste that made nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlapping paste callbacks both forward the same omissions
- confidence: sure

## A pending connection can write into the document opened during the drag
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:88 (connectAction)
- scenario: Pick a saved Stoat file, then start a connection from Start while the file is still reading. Let Open replace the scene with a saved copy that also has a node named Start, then release on a box. The action retains only the source ID and uses the live picker at release, so it can link two boxes in the newly opened document. The press belonged to an earlier incarnation of Start and should be canceled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: connection source incarnation is never checked at commit
- confidence: likely

## Rounded box painters leave unpainted corners pickable
- where: apps/guide-stoat/src/steps/27-clipboard/drawBox.ts:21 (BOX_PAINTER)
- scenario: Zoom in and click near the extreme corner of a Stoat box, inside its pose rectangle but outside the rounded fill, stroke, and screen-space pick tolerance. The box is picked because the registered painter supplies no silhouette and shapeCoversPoint accepts that fallback. A pointer in the transparent corner should pass through to what is underneath.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the painter declares rounded geometry only in its paint callback
- confidence: sure

## Page navigation fits pages the editor has hidden
- where: apps/guide-stoat/src/steps/27-clipboard/commands.ts:85 (commandsOf)
- scenario: Hide Page 2 in Paint order and click Next page while viewing Page 1. The command cycles through all placed pages and fits the blank region where Page 2 sits, even though the editor has removed that page's paper and caption. Fit page uses the same unfiltered list and can keep the view fitted to that hidden page. Navigation should choose among the shown pages.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: line
- cause: view commands use placement data without the visibility filter
- confidence: sure

## Add box can create a box inside a hidden lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:35 (laneOf)
- scenario: Hide the lane or Page 1 using the Paint order visibility control. With space in the lane, Add box stays enabled and creates an undoable box that cannot be seen while the lane remains hidden. The command should decline when there is no shown lane to add to.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the target lookup includes effectively hidden nodes
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/model.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts

<!-- done: 5 findings, files read: 14 -->
