## Grouping a connector lets a second connector join the same boxes
- where: apps/guide-stoat/src/steps/47-diagram/diagram.ts:36 (canConnectIn)
- scenario: Select an existing connector together with its endpoints and group them on their original page. Enter the group and connect the same boxes using different ports. Group reparents the selected connector into the new group, while the duplicate check scans only direct children of the page, so it accepts a second connector despite Stoat's one-connector rule.
- evidence: read
- severity: medium
- size: function
- cause: duplicate lookup assumes canonical follower parent
- confidence: sure

## Page commands operate on the previous page when the canvas shows only the pasteboard
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:68 (useCommands)
- scenario: View a page, then pan until every page is outside the canvas. Page as SVG, Page as PNG, Add chart, and Auto layout remain enabled and target the last page. These commands describe the page in view, so they should refuse here. In particular, Add chart and Auto layout can change a page the user cannot see. The frame exposes `pages.current` separately from `pages.shown`, which falls back to the last or first page.
- evidence: read
- severity: medium
- size: function
- cause: in-view commands use the page navigation fallback
- confidence: sure

## PDF export is enabled for a document with no pages
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:76 (useCommands)
- scenario: Save the initial document in Chapter 11 and open it in Chapter 47. It has the same layers and can load through the older-label upgrade, but has no page run. Pages as PDF is still available and passes an empty page list to the writer, which rejects zero regions. The command should be disabled with a reason until a page exists.
- evidence: read
- severity: low
- size: line
- cause: missing page-count eligibility check
- confidence: sure

## Fit page silently does nothing in a document with no pages
- where: apps/guide-stoat/src/steps/47-diagram/commands.ts:101 (useCommands)
- scenario: Open the unpaged document saved by Chapter 11 and invoke Fit page from the View menu or toolbar. The action is enabled but takes no action because `pages.shown` is null. It should be disabled with a reason, as Chapter 46's action was.
- evidence: read
- severity: low
- size: line
- cause: removed eligibility check
- confidence: sure

## Fit page can use the canvas width from before a sidebar resize
- where: apps/guide-stoat/src/steps/47-diagram/sideFit.ts:39 (useSideFit)
- scenario: Widen the sidebar with the keyboard seam and immediately invoke Fit page, before the stage's deferred size measurement has reached Stoat. Fit page computes the scale and center from the old, wider canvas, leaving the page clipped or off-center on the new canvas until the user fits again. The layout browser test explicitly retries the Fit page click to get past this window.
- evidence: read
- severity: low
- size: line
- cause: deferred stage measurement used by the fit command
- confidence: sure

## Files read

apps/guide-stoat/src/steps/47-diagram/commands.ts
apps/guide-stoat/src/steps/47-diagram/cursors.ts
apps/guide-stoat/src/steps/47-diagram/diagram.ts
apps/guide-stoat/src/steps/47-diagram/document.ts
apps/guide-stoat/src/steps/47-diagram/drawBox.ts
apps/guide-stoat/src/steps/47-diagram/edits.ts
apps/guide-stoat/src/steps/47-diagram/exporting.ts
apps/guide-stoat/src/steps/47-diagram/file.ts
apps/guide-stoat/src/steps/47-diagram/large.ts
apps/guide-stoat/src/steps/47-diagram/menus.ts
apps/guide-stoat/src/steps/47-diagram/model.ts
apps/guide-stoat/src/steps/47-diagram/paint.ts
apps/guide-stoat/src/steps/47-diagram/preset.ts
apps/guide-stoat/src/steps/47-diagram/sideFit.ts
apps/guide-stoat/src/steps/47-diagram/theme.ts
apps/guide-stoat/src/steps/47-diagram/toolbars.tsx

<!-- done: 5 findings, files read: 16 -->
