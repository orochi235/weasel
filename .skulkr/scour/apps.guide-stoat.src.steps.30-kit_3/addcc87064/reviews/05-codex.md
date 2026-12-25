## Start's color slider reports the first swatch for an off-palette fill
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)
- scenario: Select Start and paint it with a custom color outside BOX_COLORS. The slider displays and announces the first swatch even though Start has a different fill. Pressing Home at that apparent minimum cannot apply the first swatch because the slider sees no change. The control should represent the unmatched fill and let users choose the first swatch directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unmatched fill index clamped to first swatch
- confidence: sure

## Link clipping reverses the arrow when its boxes partly overlap
- where: apps/guide-stoat/src/steps/30-kit/link.ts:30 (endsOf)
- scenario: Connect two 120×80 boxes, then drag them onto the same horizontal line with their centers 90 units apart. Each center lies outside the other box, so both edge tests pass. The source edge is 60 units right of the source center and the destination edge is only 30 units right of that center. The arrow draws leftward through the overlap even though the destination lies to the right. There is no exposed segment between the boxes in this state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: clipped endpoints checked independently
- confidence: sure

## An older Open can overwrite the file chosen later
- where: apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)
- scenario: Choose a large save, then choose a smaller save while the first file's text is still being read. The picker releases its gesture guard before the read, so the second Open can finish first. The first Open then replaces its scene, undo history, and status. An older read failure likewise overwrites the newer status. Chapter 13 already tests that only the latest chosen file may report or load.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/commands.ts
- size: function
- cause: no latest-selection check after asynchronous file read
- confidence: sure

## Canceling a color drag can replace the original fill
- where: apps/guide-stoat/src/steps/30-kit/toolbars.tsx:107 (HistoryBar)
- scenario: Paint Start with a custom color, drag its history slider to a different swatch, and press Escape. Slider rollback emits the starting thumb index, which was clamped to zero. The onInput handler writes the first swatch in place of the original custom fill. Cancel should restore the exact original fill and close the coalescing session.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/30-kit/edits.ts
- size: function
- cause: rollback reconstructs the fill from a lossy thumb index
- confidence: sure

## Files read

apps/guide-stoat/src/steps/30-kit/edits.ts
apps/guide-stoat/src/steps/30-kit/file.ts
apps/guide-stoat/src/steps/30-kit/fonts.ts
apps/guide-stoat/src/steps/30-kit/handle.ts
apps/guide-stoat/src/steps/30-kit/label.ts
apps/guide-stoat/src/steps/30-kit/lane.ts
apps/guide-stoat/src/steps/30-kit/link.ts
apps/guide-stoat/src/steps/30-kit/menus.ts
apps/guide-stoat/src/steps/30-kit/pages.ts
apps/guide-stoat/src/steps/30-kit/paint.ts
apps/guide-stoat/src/steps/30-kit/prefs.ts
apps/guide-stoat/src/steps/30-kit/preset.ts
apps/guide-stoat/src/steps/30-kit/properties.ts
apps/guide-stoat/src/steps/30-kit/rulers.ts
apps/guide-stoat/src/steps/30-kit/shell.ts
apps/guide-stoat/src/steps/30-kit/stencilDrop.ts
apps/guide-stoat/src/steps/30-kit/stencilHandler.ts
apps/guide-stoat/src/steps/30-kit/stencils.ts
apps/guide-stoat/src/steps/30-kit/toolbars.tsx
apps/guide-stoat/src/steps/30-kit/tools.ts

<!-- done: 4 findings, files read: 20 -->
