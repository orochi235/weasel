## Add box counts boxes made by unrelated commands when choosing its next label
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:43 (addBox)
- scenario: Draw a box with the Box tool before first using Add box. The first Add box is labeled Box 2 and uses the second slot's paint because addedBoxesOf counts every box outside the four opening IDs. The first box made by Add box should use Box 1 and the first paint.
- evidence: read
- severity: low
- size: design
- cause: box identity used as a proxy for creation source
- confidence: sure

## An older Open can overwrite the most recently chosen document
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Choose a large saved file, then reopen the picker after it closes and choose a small saved file while the first file is still being read. The small file loads first, but the earlier read can finish last and replace its scene, history, and status. The file chosen last should win. The earlier 11-save chapter already guards this sequence with a per-scene latest request.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: function
- cause: asynchronous reads lack a request identity
- confidence: sure

## Moving linked boxes into partial overlap reverses the arrow
- where: apps/guide-stoat/src/steps/32-editor/link.ts:30 (endsOf)
- scenario: Connect two 120-unit-wide boxes while separated, then move the destination until it is 100 units to the right of the source on the same row. Each center remains outside the other box, so both edge intersections pass the check. The source edge is at x=120 and the destination edge at x=100 relative to the source left edge. The arrow points left across the overlap even though the destination is on the right. The link should be suppressed when its endpoints cross along the center line.
- evidence: read
- severity: medium
- size: function
- cause: independent edge checks omit endpoint ordering
- confidence: sure

## Start's color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)
- scenario: Select Start and delete it. The slider still offers an editable blue value and accepts keyboard or pointer input, but setBoxColor returns immediately because there is no Start box. The control should indicate that its target is unavailable.
- evidence: read
- severity: low
- size: line
- cause: missing target shares the fallback value for an off-palette fill
- confidence: sure

## Canceling a color drag can replace Start's gradient with blue
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Run Recolor until Start receives Done's gradient, move the color slider, then cancel the edit. The slider's default rollback sends its initial thumb value to onInput. That value was zero because the gradient has no palette index, so the callback writes blue instead of restoring the gradient. A canceled edit should restore the original fill.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: design
- cause: rollback uses the displayed palette index instead of the original fill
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
