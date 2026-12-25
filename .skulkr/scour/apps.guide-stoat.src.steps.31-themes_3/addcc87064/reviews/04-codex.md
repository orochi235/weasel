## Links run backward when connected boxes overlap
- where: apps/guide-stoat/src/steps/31-themes/link.ts:32 (endsOf)
- scenario: Connect two 120-by-80 boxes side by side, then move them so their centers are 90 units apart horizontally. Both centers remain outside the opposite box. With centers at x=0 and x=90, the returned endpoints are x=60 and x=30, so the arrow points back toward the source through the overlap. There is no exposed segment between the facing edges, so the link should be hidden until the boxes separate.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: separate center containment checks miss overlapping edge intervals
- confidence: sure

## The color slider announces blue for a gradient or a missing box
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:95 (HistoryBar)
- scenario: Use Recolor to rotate the opening gradient onto Start, or delete Start. The slider presents the first blue palette value in both cases, and after deletion it still accepts edits that change nothing. It should distinguish a non-palette fill and disable editing when Start is gone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown and missing fills share the first palette index
- confidence: sure

## Canceling a color drag can still repaint Start and leave its history entry open
- where: apps/guide-stoat/src/steps/31-themes/toolbars.tsx:108 (HistoryBar)
- scenario: Paint Start a custom color outside the slider palette, then drag the history slider and cancel with Escape. The slider sends the starting thumb through onInput on rollback, which writes the first palette color instead of restoring the original fill. Cancellation also skips onChange, so the handler that seals the history entry never runs and the next drag can merge into it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/edits.ts
- size: design
- cause: slider rollback writes a palette index through persisted edits
- confidence: sure

## Add box reuses a label already in the lane after a deletion
- where: apps/guide-stoat/src/steps/31-themes/edits.ts:54 (addBox)
- scenario: Add two boxes, delete Box 1, then add another. With one added box remaining, the new box is also named Box 2, leaving two of the command's automatic labels identical. Number allocation should account for the labels still in use.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the count of surviving boxes is used as the next label number
- confidence: sure

## A slow Open can overwrite the result of a later Open
- where: apps/guide-stoat/src/steps/31-themes/file.ts:29 (openFromFile)
- scenario: Choose a large saved document, then invoke Open again while the first file is still being read and choose a smaller document. The file picker releases its gesture hold before file.text() finishes. If the smaller document finishes first, the older request subsequently replaces its scene, history, and status. The latest selected document should win.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/31-themes/commands.ts
- size: function
- cause: overlapping asynchronous opens commit in completion order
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
