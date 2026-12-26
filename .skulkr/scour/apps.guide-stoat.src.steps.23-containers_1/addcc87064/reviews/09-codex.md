## Drawing a box while inside a group inserts it outside the group
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Double-click into the initial Work/Done group, switch to the Box tool, and draw on page 1. The insert gesture resolves the entered group for snapping and placement, but the custom commit resolves a site from the press point alone and attaches the new box directly to the page. The box should land in the same container the gesture used.
- evidence: read
- severity: medium
- size: function
- cause: commit drops insertInto and canDropInto
- confidence: sure

## The color slider announces the previous fill during a drag
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's blue swatch to purple without releasing. The canvas previews purple and the slider moves, but the thumb's value text still describes blue because Stoat supplies text derived from the stored fill and the slider moves the thumb while retaining its metadata. The value text should describe the previewed swatch.
- evidence: read
- severity: low
- size: function
- cause: thumb text reads only committed color
- confidence: sure

## Page navigation can take the user to a hidden page
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:157 (StoatEditor)
- scenario: Hide page 2 in Paint order, fit page 1, then click Next page. The canvas navigates to page 2 even though its paper, caption and content are hidden. Fit page can then keep framing this blank area because the commands choose from all pages while the main canvas shows only visible ones.
- evidence: read
- severity: medium
- size: line
- cause: navigation receives unfiltered pages
- confidence: sure

## The Box tool inserts invisible boxes when the Boxes layer is hidden
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:47 (BoxInsert)
- scenario: Unlock Backdrop and hide Boxes in Paint order, then draw a box in the workspace. The hidden pages refuse the insert and the top-level insertion site chooses the visible, unlocked Backdrop layer. The custom commit discards that site's layer and writes both nodes to the hidden Boxes layer, so the preview vanishes on release even though history records a Draw box entry.
- evidence: read
- severity: medium
- size: function
- cause: hard-coded destination layer overrides the insertion site
- confidence: sure

## The last-operation panel covers the open keymap on narrow canvases
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:172 (.stoat-last-operation)
- scenario: With the sidebar leaving about 160px for the stage, draw a box to show its operation panel and press A to open Arrange. The panel's 260px preferred width shrinks to the entire stage minus its two margins. Both overlays occupy the same bottom edge and the later panel covers the keymap labels. The two overlays need distinct space when shown together.
- evidence: read
- severity: low
- size: design
- cause: corner overlays share a bottom edge without a joint width constraint
- confidence: likely

## Files read

apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx
apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx
apps/guide-stoat/src/steps/23-containers/PageCaption.tsx
apps/guide-stoat/src/steps/23-containers/SelectionList.tsx
apps/guide-stoat/src/steps/23-containers/Stoat.css
apps/guide-stoat/src/steps/23-containers/Stoat.tsx
apps/guide-stoat/src/steps/23-containers/StylePanel.tsx
apps/guide-stoat/src/steps/23-containers/TreePanel.tsx
apps/guide-stoat/src/steps/23-containers/canAddPage.ts
<!-- done: 5 findings, files read: 9 -->
