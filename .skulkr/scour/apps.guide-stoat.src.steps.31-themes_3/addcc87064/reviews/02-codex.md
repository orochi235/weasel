## An earlier Open can overwrite the document opened by a later Open
- where: apps/guide-stoat/src/steps/31-themes/file.ts:24 (openFromFile)
- scenario: Choose a large Stoat save and then open a small save while the first file is still being read. The picker releases its hold when the file is chosen, and the Open action starts each call independently. If the first read finishes last, it replaces the second document, history, and status. The later Open should take precedence.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/commands.ts
- size: function
- cause: concurrent file reads have no latest-request check
- confidence: likely

## A link points backwards when its boxes partially overlap
- where: apps/guide-stoat/src/steps/31-themes/link.ts:30 (endsOf)
- scenario: Connect two 120-by-80 boxes on the same row with left edges at x=0 and x=90, or drag one of two linked boxes to that position. Neither center lies inside the other box, so the source exit at x=120 and destination entry at x=90 are both accepted. The arrow points left through the overlap even though the destination is to the right. The link should suppress this reversed segment, consistent with the existing suppression when either box contains the other center.
- evidence: read
- severity: low
- fix:
- size: function
- cause: each intersection is validated independently of endpoint order
- confidence: sure

## Canceling a color-slider drag can change Start's fill
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)
- scenario: Paint Start with a color outside the six slider swatches, drag the History slider, and press Escape. The Slider edit protocol sends the starting thumb back through onInput. That thumb encodes palette index zero, so the rollback paints Start blue instead of restoring its original fill. The same happens when Recolor gives Start the opening gradient.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: rollback uses a lossy palette index instead of the original fill
- confidence: sure

## Canceling a color-slider drag leaves the next edit in the canceled drag's undo entry
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:109 (HistoryBar)
- scenario: With Start on a palette color, drag the slider, press Escape, then immediately drag it again. The first drag records a Color entry and the rollback writes through the same coalescing key. Cancellation never calls onChange, the only callback that seals the run, so the next drag can coalesce into the canceled edit. Cancel should discard the temporary history and close the edit before another begins.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: function
- cause: live document writes have no canceled-gesture history handling
- confidence: sure

## The color slider appears editable after Start has been deleted
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)
- scenario: Select Start and delete it with the toolbar. The History bar still presents an editable slider reporting the first swatch, but its input calls setBoxColor with the deleted ID and has no effect. The control should be unavailable while its target is missing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the slider treats a missing node as the first palette entry
- confidence: sure

## Files read
apps/guide-stoat/src/steps/31-themes/edits.ts
apps/guide-stoat/src/steps/31-themes/file.ts
apps/guide-stoat/src/steps/31-themes/fonts.ts
apps/guide-stoat/src/steps/31-themes/handle.ts
apps/guide-stoat/src/steps/31-themes/label.ts
apps/guide-stoat/src/steps/31-themes/lane.ts
apps/guide-stoat/src/steps/31-themes/link.ts
apps/guide-stoat/src/steps/31-themes/menus.ts
apps/guide-stoat/src/steps/31-themes/pages.ts
apps/guide-stoat/src/steps/31-themes/paint.ts
apps/guide-stoat/src/steps/31-themes/prefs.ts
apps/guide-stoat/src/steps/31-themes/preset.ts
apps/guide-stoat/src/steps/31-themes/properties.ts
apps/guide-stoat/src/steps/31-themes/rulers.ts
apps/guide-stoat/src/steps/31-themes/shell.ts
apps/guide-stoat/src/steps/31-themes/stencilDrop.ts
apps/guide-stoat/src/steps/31-themes/stencilHandler.ts
apps/guide-stoat/src/steps/31-themes/stencils.ts
apps/guide-stoat/src/steps/31-themes/theme.ts
apps/guide-stoat/src/steps/31-themes/toolbars.tsx
apps/guide-stoat/src/steps/31-themes/tools.ts
<!-- done: 5 findings, files read: 21 -->
