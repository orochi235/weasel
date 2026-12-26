## Drawing inside an entered group puts the box outside the group
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Enter the existing group and draw with the Box tool. The insert gesture reads the entered group through `insertInto` for its preview and snapping, but the custom commit passes only the press point to `insertSite`. The box becomes a child of the page, so it does not move with the group. The commit should use the same container as the gesture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert drops container routing
- confidence: sure

## Page navigation can fit a hidden page
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:157 (StoatEditor)
- scenario: Hide Page 2 in Paint order, fit Page 1, then press Next page. The paper and caption use `shownPages`, while the navigation cycles through `pages`, so it zooms to the empty position of Page 2. With only one visible page, Next page should stay on that page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: navigation uses unfiltered pages
- confidence: sure

## Drawing a box on the locked Boxes layer throws on release
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:45 (BoxInsert)
- scenario: Lock the Boxes layer from Paint order, then select the Box tool and drag over Page 1. The insert action still previews the drag. On release the custom commit asks the scene to add an ordinary mark to the locked layer, which the scene rejects by throwing. The insert should refuse cleanly before applying the batch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom insert skips the layer lock check
- confidence: sure

## Long box and group names clip their page names out of the list
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:188 (.stoat-list-row)
- scenario: Draw a box with a label longer than the sidebar or group several boxes so their combined name exceeds the available width. The no-wrap list and the first flex child's automatic minimum width push the page name past the clipped label cell. The list should truncate the node name while keeping its page visible.
- evidence: read
- severity: low
- fix:
- size: line
- cause: flex children cannot shrink below their text width
- confidence: sure

## The Start color slider resets the fill opacity
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:35 (BoxColorSlider)
- scenario: Use Style to set Start's solid fill to 50% opacity, then step Start's color to the next swatch. The slider previews and installs the helper's fresh fill with no paint opacity, so the box becomes fully opaque. The palette step should change the color and keep the existing solid's opacity, as the kit's color-edit action does.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts
- size: function
- cause: palette step replaces the entire fill
- confidence: sure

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
