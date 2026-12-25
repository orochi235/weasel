## Canceling a stencil drag with Escape can still insert the stencil
- where: apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx:62 (StencilPalette)
- scenario: Drag a stencil beyond the threshold, return over its button, press Escape while holding the mouse and release over the button → the canceled pointer session no longer handles the release, and the native button click invokes ingest. The canceled drag should leave the scene alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: click suppression only runs on normal release
- confidence: likely

## Grid guidance promises relative CSS units the field cannot parse
- where: apps/guide-stoat/src/steps/27-clipboard/GridField.tsx:5 (SPACING_DISPLAY)
- scenario: Enter a CSS length such as 2rem after following the field's source documentation → the absolute-unit table has no rem conversion and the edit is rejected. The documented accepted units should match the field.
- evidence: read
- severity: low
- fix:
- size: line
- cause: absolute-unit table described as all CSS length units
- confidence: sure

## Hidden boxes still attract the connector endpoint
- where: apps/guide-stoat/src/steps/27-clipboard/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide a box with Paint order and drag a connector near its former center → the source offers the invisible center and pulls the endpoint there, but the connector's final canvas pick cannot land on that hidden box. Visible boxes should be the center targets.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: render-order enumeration and geometry lookup do not check visibility
- confidence: sure

## Boxes can select objects the canvas and Select All exclude
- where: apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx:76 (SelectionList)
- scenario: Hide or lock Start from Paint order, clear the selection, then click Start in Boxes → applyClick selects the id directly even though canvas picking and Select All exclude it. Shift-range likewise uses a row order that includes those nodes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: function
- cause: row activation and range order bypass effective scene flags
- confidence: sure

## Paint order leaves a hidden page's paper and caption visible
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:109 (StoatEditor)
- scenario: Turn off the page row's visibility in Paint order → its scene subtree disappears, but the separate paper layer and main-canvas caption still use every placed page and continue drawing that sheet as visible. The page's visibility switch should hide those visuals as well.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paper and captions use unfiltered page layout
- confidence: sure

## The overview can shrink a box past the main canvas's minimum
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:285 (StoatEditor)
- scenario: Select a box and drag its resize handle in the editable overview → it writes into the same scene without Stoat's 60-by-40 clamp, which the main canvas enforces for the same box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selectTool configuration only passed to the main canvas
- confidence: sure

## The Start color slider shows blue when the box has no matching fill
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx:227 (StoatEditor)
- scenario: Set Start to an off-palette fill in Style, or delete Start → colorIndexOf returns -1 and the thumb announces the first blue color. With Start deleted, the enabled thumb also invokes an edit that cannot change anything.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unmatched and absent targets coerced to the first color
- confidence: sure

## A widened sidebar pushes controls outside a narrower editor frame
- where: apps/guide-stoat/src/steps/27-clipboard/Stoat.css:55 (.stoat-body)
- scenario: Set the panels to 480 px in Preferences and open Stoat in a 900 px-wide frame → the main column has a 560 px canvas and the sidebar cannot shrink, so the row exceeds the frame even before the resize handle and padding. The panel controls should remain reachable within the editor.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fixed canvas and nonshrinking sidebar without responsive layout or body scrolling
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/ActionButton.tsx
apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx
apps/guide-stoat/src/steps/27-clipboard/DispatchLog.tsx
apps/guide-stoat/src/steps/27-clipboard/GridField.tsx
apps/guide-stoat/src/steps/27-clipboard/HistoryPanel.tsx
apps/guide-stoat/src/steps/27-clipboard/PageCaption.tsx
apps/guide-stoat/src/steps/27-clipboard/Preferences.tsx
apps/guide-stoat/src/steps/27-clipboard/SelectionList.tsx
apps/guide-stoat/src/steps/27-clipboard/StencilPalette.tsx
apps/guide-stoat/src/steps/27-clipboard/Stoat.css
apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
apps/guide-stoat/src/steps/27-clipboard/StylePanel.tsx
apps/guide-stoat/src/steps/27-clipboard/TreePanel.tsx
apps/guide-stoat/src/steps/27-clipboard/arrange.ts
apps/guide-stoat/src/steps/27-clipboard/centers.ts

<!-- done: 8 findings, files read: 15 -->
