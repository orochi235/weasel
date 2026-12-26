## Zoom Out can zoom in after Fit page
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:59 (commandsOf)
- scenario: Fit a 600-unit page in a 170 CSS-pixel-wide stage with enough height. The fit uses 16 pixels of padding on each side and sets the scale to 0.23. Zoom Out multiplies by 0.8 and clamps the result to 0.25, increasing the scale and clipping the page.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/pages.ts
- size: function
- cause: page fitting and incremental zoom use different lower bounds
- confidence: sure

## Next page can navigate to paper the canvas deliberately hides
- where: apps/guide-stoat/src/steps/23-containers/commands.ts:107 (commandsOf)
- scenario: Hide page 2 and invoke Next page from page 1. The command uses the full placed-page array and fits page 2, even though the canvas filters that page out of the paper and caption layers and suppresses its contents. Fit page then fits the same blank location.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/Stoat.tsx
- size: line
- cause: navigation receives a different page set from the paper layer
- confidence: sure

## Resizing a labeled box leaves its text at the old center
- where: apps/guide-stoat/src/steps/23-containers/document.ts:41 (label)
- scenario: Select Start and drag its right resize handle left until the box is 60 units wide. The label was created as a separate fixed 120-by-80 child, and the resize action holds children in place. Its text stays centered 60 units from the old left edge, at the new right edge, instead of moving to the center of Start. The same issue affects labels on boxes added through Edit → Add box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts, apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx, apps/guide-stoat/src/steps/23-containers/drawBox.ts
- size: design
- cause: fixed child label geometry has no dependency on its box's geometry
- confidence: sure

## Opening a document leaves the previous document's guides active after clearing their undo entries
- where: apps/guide-stoat/src/steps/23-containers/file.ts:37 (openFromFile)
- scenario: Save a file, place a ruler guide, and reopen the saved file. The guide stays visible and attracts snaps in the reopened document, but the scene load discarded the history entry that placed it. The same file opened in a fresh Stoat starts without that guide.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/rulers.ts, apps/guide-stoat/src/steps/23-containers/Stoat.tsx, apps/guide-stoat/src/steps/23-containers/commands.ts
- size: design
- cause: document replacement clears scene history while retaining the session guide store
- confidence: sure

## Lane slots allow ordinary widened boxes to overlap their neighbors
- where: apps/guide-stoat/src/steps/23-containers/lane.ts:14 (LANE_LAYOUT)
- scenario: Add four boxes to the 560-unit lane, then widen one to 200 units using its resize handle. Adjacent slot centers are only 140 units apart. The widened box extends 100 units from its center and an ordinary neighbor extends 60, so their painted bodies overlap by 20 units. The layout uses child count alone and keeps accepting a layout that no longer has room for its children.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts
- size: design
- cause: slot spacing ignores child widths
- confidence: likely

## Files read

apps/guide-stoat/src/steps/23-containers/commands.ts
apps/guide-stoat/src/steps/23-containers/connect.ts
apps/guide-stoat/src/steps/23-containers/document.ts
apps/guide-stoat/src/steps/23-containers/drawBox.ts
apps/guide-stoat/src/steps/23-containers/edits.ts
apps/guide-stoat/src/steps/23-containers/file.ts
apps/guide-stoat/src/steps/23-containers/lane.ts
apps/guide-stoat/src/steps/23-containers/menus.ts
apps/guide-stoat/src/steps/23-containers/model.ts
apps/guide-stoat/src/steps/23-containers/pages.ts
apps/guide-stoat/src/steps/23-containers/paint.ts
apps/guide-stoat/src/steps/23-containers/paper.ts
apps/guide-stoat/src/steps/23-containers/preset.ts
apps/guide-stoat/src/steps/23-containers/properties.ts
apps/guide-stoat/src/steps/23-containers/rulers.ts
apps/guide-stoat/src/steps/23-containers/sideFit.ts
<!-- done: 5 findings, files read: 16 -->
