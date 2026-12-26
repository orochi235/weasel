## Drawing a box inside an entered group puts it outside the group
- where: apps/guide-stoat/src/steps/23-containers/BoxInsert.tsx:37 (BoxInsert)
- scenario: Enter the initial Work/Done group and draw a box inside it. The insert session uses the entered group to choose the snapping and preview frame, but BoxInsert looks up the site using only the press point and inserts the box as a sibling of the group on Page 1. Moving the group then leaves the new box behind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit drops the active insert container and its admission policy
- confidence: sure

## The Start color slider announces the previous swatch during a drag
- where: apps/guide-stoat/src/steps/23-containers/BoxColorSlider.tsx:31 (BoxColorSlider)
- scenario: Drag the initial blue Start box to purple without releasing. The canvas previews purple and the thumb moves to index 1, but its aria-valuetext still says #9ecae1. The Slider previews the changed thumb value without replacing the caller-supplied valueText, and that text comes from stored scene data, which changes only on release.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spoken label is bound to the committed value
- confidence: sure

## Adding a fourth default page cuts off the overview's end pages
- where: apps/guide-stoat/src/steps/23-containers/Stoat.tsx:163 (StoatEditor)
- scenario: Click Add page twice in a fresh document. The run is at least 2,400 world units wide and includes gaps, so at the default fit minimum of 0.1 it exceeds the entire 240px overview. The fit centers the run and cuts off both ends even though this canvas is meant to show every page.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: overview fit inherits the interactive canvas zoom floor
- confidence: sure

## A long box label pushes its page name out of the Boxes list
- where: apps/guide-stoat/src/steps/23-containers/Stoat.css:188
- scenario: Set the Box tool's label to a long sentence and draw a box on Page 2. The Boxes row's flex children inherit the ItemList row's nowrap rule and retain their minimum content widths, so the long label pushes Page 2 beyond the clipped label cell. The row needs to keep its page visible when the box name exceeds the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the box name has no independent shrink and truncation rule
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

<!-- done: 4 findings, files read: 9 -->
