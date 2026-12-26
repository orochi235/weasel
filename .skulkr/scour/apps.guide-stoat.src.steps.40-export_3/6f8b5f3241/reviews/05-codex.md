## Links miss the outline of a box skewed by a resize
- where: apps/guide-stoat/src/steps/40-export/link.ts:34 (edgeToward)
- scenario: Connect a turned box to another box outside its group, then stretch the group horizontally with a side resize handle. The resize can leave the turned child with an affine transform relative to the link's frame. The link computes the intersection by undoing rotation alone, so its tip can end inside the painted box or leave a gap. The intersection should use the same affine frame as the painted box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affine pose transform ignored
- confidence: likely

## An export can download under the page's old name
- where: apps/guide-stoat/src/steps/40-export/exporting.ts:70 (exportBoxes)
- scenario: Start SVG export while an imported picture on the page is loading, then rename the page in the page strip. The export capture retries and resolves the page by id against the new revision, so the SVG title uses the new name. The download name is computed from the original PlacedPage and still uses the old name. Both names should come from the captured revision.
- evidence: read
- severity: low
- fix: packages/export/src/exportPages.ts, packages/export/src/captureExport.ts
- size: design
- cause: filename uses pre-capture page metadata
- confidence: sure

## The PDF export menu offers a command that always fails for a pageless document
- where: apps/guide-stoat/src/steps/40-export/menus.ts:62 (MENUS)
- scenario: Open a pageless Stoat JSON file saved by Chapter 11. File → Export enables Pages as PDF even though no pages exist. Choosing it sends an empty list to the export registry, which rejects and produces a failure toast. The row should be disabled with a no-pages reason, as the SVG and PNG rows already are.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: line
- cause: PDF command has no page availability guard
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/exporting.ts
apps/guide-stoat/src/steps/40-export/large.ts
apps/guide-stoat/src/steps/40-export/link.ts
apps/guide-stoat/src/steps/40-export/menus.ts
apps/guide-stoat/src/steps/40-export/overview.ts
apps/guide-stoat/src/steps/40-export/prefs.ts
apps/guide-stoat/src/steps/40-export/preset.ts
apps/guide-stoat/src/steps/40-export/toolbars.tsx

<!-- done: 3 findings, files read: 8 -->
