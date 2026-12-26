## Next Page navigates to hidden paper
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:157 (StoatEditor)
- scenario: On Page 1, hide Page 2 through the Paint order checkbox, then click Next page. The action fits Page 2's empty workspace because it receives both placed pages, while the paper and caption use only shown pages. Page navigation should use the pages the editor can display.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/23-containers/commands.ts
- size: function
- cause: navigation uses unfiltered pages
- confidence: sure

## Drawing on a locked page can commit a fully clipped box on another page
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Lock the Page 1 node in Paint order and draw a small box wholly inside Page 1. The insert site falls back to Page 2, where the stored pose retains its Page 1 world position because Stoat has the pasteboard on. Page 2 clips the entire box and its label, but Draw box still records a successful edit. A draw should either produce a visible box or decline the edit.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/deps/insertSite.ts
- size: function
- cause: fallback page clips the preserved world pose
- confidence: sure

## The Box tool inserts outside an entered group
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Double-click the seeded Work/Done group to enter it, switch to Box, and draw inside the group. The insert action uses the entered group as the parent for snapping, but BoxInsert supplies only the press point to insertSite and creates the box directly under Page 1. Leaving the group and moving it leaves the new box behind.
- evidence: read
- severity: medium
- size: function
- cause: commit omits the canvas insertInto and canDropInto deps
- confidence: sure

## The color slider announces the old color during a preview
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag Start's slider from the initial blue to purple and keep holding. The Slider updates the thumb's numeric value and Stoat previews purple on the canvas, but the thumb still exposes blue in aria-valuetext until release. The spoken value should follow the previewed thumb value.
- evidence: read
- severity: low
- size: function
- cause: thumb text is derived only from committed scene data
- confidence: sure

## At 100 percent the page caption overlays the ruler markings
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:249 (StoatEditor)
- scenario: Enable rulers and click the 100% toolbar command. Page 1's corner is at the stage origin, so the caption is drawn into the ruler corner and top strip. The caption comes after the ruler in paint order and obscures markings where they overlap. Ruler chrome should cover page overlays in the ruler strips.
- evidence: read
- severity: low
- size: line
- cause: page caption paints above ruler chrome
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
