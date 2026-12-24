## An older Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/40-export/file.ts:36 (openFromFile)
- scenario: Choose a large saved JSON file, then choose New or open a smaller file while the first file's asynchronous text read is pending. The first Open applies its scene and history when its read completes, overwriting the newer document. Only the latest document command should determine the document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: design
- cause: unguarded asynchronous document replacement
- confidence: sure

## Overlapping boxes can make the link point backward
- where: apps/guide-stoat/src/steps/40-export/link.ts:34 (endsOf)
- scenario: Move two linked 120-wide boxes so their centers lie on the same horizontal line 90 units apart. Neither center is inside the other box, so both edge lookups succeed, but the edge of the source is at x=60 and the near edge of the target is at x=30 relative to the source center. The arrow points left across the overlap even though the target is to the right. Suppress the reversed segment when the facing edges cross.
- evidence: read
- severity: low
- fix:
- size: line
- cause: edge ordering is never checked
- confidence: sure

## Canceling the color slider can replace a custom fill with blue
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:90 (HistoryBar)
- scenario: Paint Start with a custom color or use Recolor to give it a gradient, drag Start's color slider, then press Escape. The slider rolls back through onInput with the starting thumb index, which Math.max mapped from -1 to 0. This writes palette blue in place of the original fill. Cancel should restore the original fill and discard the preview edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/edits.ts
- size: function
- cause: lossy slider value used as rollback state
- confidence: sure

## The Start color slider stays enabled when there is no Start box
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:98 (HistoryBar)
- scenario: Open the large document or delete Start. The color slider remains keyboard-focusable and offers a value and adjustable range, but setBoxColor returns without changing anything because ID.start no longer resolves to a box. The control should be unavailable in that state.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/exporting.ts
apps/guide-stoat/src/steps/40-export/file.ts
apps/guide-stoat/src/steps/40-export/fonts.ts
apps/guide-stoat/src/steps/40-export/handle.ts
apps/guide-stoat/src/steps/40-export/icons.ts
apps/guide-stoat/src/steps/40-export/label.ts
apps/guide-stoat/src/steps/40-export/lane.ts
apps/guide-stoat/src/steps/40-export/large.ts
apps/guide-stoat/src/steps/40-export/link.ts
apps/guide-stoat/src/steps/40-export/menus.ts
apps/guide-stoat/src/steps/40-export/paint.ts
apps/guide-stoat/src/steps/40-export/prefs.ts
apps/guide-stoat/src/steps/40-export/preset.ts
apps/guide-stoat/src/steps/40-export/properties.ts
apps/guide-stoat/src/steps/40-export/rulers.ts
apps/guide-stoat/src/steps/40-export/shell.ts
apps/guide-stoat/src/steps/40-export/stencilDrop.ts
apps/guide-stoat/src/steps/40-export/stencilHandler.ts
apps/guide-stoat/src/steps/40-export/stencils.ts
apps/guide-stoat/src/steps/40-export/theme.ts
apps/guide-stoat/src/steps/40-export/toolbars.tsx
apps/guide-stoat/src/steps/40-export/tools.ts

<!-- done: 4 findings, files read: 22 -->
