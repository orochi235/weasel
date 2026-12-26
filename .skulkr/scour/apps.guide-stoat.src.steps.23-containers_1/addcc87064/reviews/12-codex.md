## The color slider removes Start's fill opacity
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:44 (BoxColorSlider)
- scenario: Select Start, lower its solid fill opacity in the Style panel, then choose another swatch with Start's color slider. The preview and commit replace the entire fill with a fully opaque solid. Changing the hue of an already solid fill should keep its opacity, as the kit's color-only Set fill operation does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/edits.ts
- size: function
- cause: color edit rebuilds the fill instead of updating its solid paint
- confidence: sure

## A box drawn on a locked page silently lands on another page
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Lock Page 1 in Paint order, then draw a box wholly inside Page 1. The insert layer is still unlocked, so the drag runs. The generic site resolver skips the locked page and chooses Page 2. The committed box keeps its Page 1 world coordinates under Page 2, whose clip can hide it completely, while the Boxes list says Page 2. The Box tool should refuse the locked destination instead of assigning the new box to a different page.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic insert-site fallback changes the page selected by the press
- confidence: sure

## Next page can navigate to a hidden page
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:157 (StoatEditor)
- scenario: Hide Page 2 in Paint order, fit Page 1, then click Next page. The command walks all pages and fits the hidden Page 2, so the visible page disappears from view and the workspace shows no paper or content there. With Page 1 the sole visible page, Next page should keep it in view. Fit page uses the same unfiltered list and can also fit a hidden page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: navigation and paper rendering receive different page lists
- confidence: sure

## A long box label pushes its page name out of the Boxes list
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:188 (.stoat-list-row)
- scenario: Draw a box with a label such as “Preparation and final review before publication” and view its row at the default sidebar width. ItemList clips the outer label, but the inner flex row has a nonwrapping node-name item with its automatic minimum width, pushing the Page 1 item beyond the clip. The name should truncate within its own space so the page remains readable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: node-name flex item cannot shrink below its text width
- confidence: sure

## Drawing a box bypasses the entered group
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Double-click the initial group with Select, switch to Box, and draw inside the entered group. The kit resolves that group through the insertInto dep for the drag, but BoxInsert resolves the destination again from only the press point. The new box is a sibling of the group on Page 1, so moving the group leaves it behind. Drawing inside an entered group should add the node to that group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: custom commit drops the active insert container
- confidence: sure

## The slider announces the previous swatch during a drag
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's slider from blue to purple without releasing it. The thumb's numeric value changes and the canvas previews purple, but the thumb's aria-valuetext still contains the stored blue swatch. Slider's edit updates only the numeric part of the thumb, so the text has to follow the active stop to describe the preview.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessible text is computed from the committed fill only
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

<!-- done: 6 findings, files read: 9 -->
