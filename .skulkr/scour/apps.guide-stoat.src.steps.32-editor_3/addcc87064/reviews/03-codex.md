## Opening a scene document accepts box data that crashes Stoat
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Open a Weasel scene document with a node whose app data is `{ "role": "box" }` and whose id is `start`. The generic snapshot decoder accepts this application data and Open installs it. HistoryBar then calls colorIndexOf, which reads the missing fill's paint. Open should reject incompatible Stoat data before replacing the live scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked application data at the file boundary
- confidence: sure

## Links point backward while their boxes partially overlap
- where: apps/guide-stoat/src/steps/32-editor/link.ts:34 (endsOf)
- scenario: Connect two 120-wide boxes side by side, then move the target until their centers are 90 units apart on the same row. Both centers are outside the other box, so the computed source edge is 60 units from the source center and the target edge is 30 units from it. The arrow points back toward the source. The link should disappear when there is no forward segment between the facing edges.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: edge order unchecked after clipping
- confidence: sure

## A pending Open can replace a newer document
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Choose a large saved document and invoke New while its text is still being read. New loads and reports the fresh document, then the pending Open replaces it and restores the old file's undo history. The newer document command should supersede the pending Open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: function
- cause: asynchronous load has no supersession check
- confidence: sure

## Canceling the color-slider drag leaves its preview in the document
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Drag Start's color to a new stop and press Escape. Slider reports cancellation through onCancel and skips onChange. Stoat has already written the preview to the box and leaves its history entry unsealed. Cancel should restore the original fill and leave the next drag independent.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: committed preview writes lack a cancellation path
- confidence: sure

## The Start color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)
- scenario: Select Start and delete it. The slider still offers an enabled control and reports the first palette color, but setBoxColor silently returns on every input because its target is gone. The control should be unavailable until Start exists again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target treated as first palette color
- confidence: sure

## Files read
apps/guide-stoat/src/steps/32-editor/edits.ts
apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/fonts.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/label.ts
apps/guide-stoat/src/steps/32-editor/lane.ts
apps/guide-stoat/src/steps/32-editor/link.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/paint.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/properties.ts
apps/guide-stoat/src/steps/32-editor/rulers.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/stencilDrop.ts
apps/guide-stoat/src/steps/32-editor/stencilHandler.ts
apps/guide-stoat/src/steps/32-editor/stencils.ts
apps/guide-stoat/src/steps/32-editor/theme.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts

<!-- done: 5 findings, files read: 20 -->
