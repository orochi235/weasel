## Drawing along one axis inserts a zero-area box
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:36 (BoxInsert)
- scenario: Draw horizontally with the Box tool, such as from (250, 60) to (330, 60). Once the gesture crosses the drag threshold, the insert action passes an 80 × 0 extent to the custom dep. It inserts and selects a collapsed box and records an undo entry. An area-less rectangle should be declined as it is by the kit's insert dep.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing extent validation in insert override
- confidence: sure

## Replaying Draw box can insert into a different group
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:40 (BoxInsert)
- scenario: Draw a box inside an entered group, leave the group, then replay the insert through the last-operation controls. The insert action supplies the original landing group in InsertEnds.parent, but the override resolves the current entered group and page again. The replay should keep the original parent or decline if that parent no longer admits the insert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pinned parent dropped
- confidence: sure

## An Escape-cancelled stencil press keeps document listeners after palette unmount
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:115 (StencilPalette)
- scenario: Hold a stencil, press Escape, and navigate away from the demo before releasing. Escape deletes the tracked carry and opens a second pointer session that unmount cannot cancel. Until a subsequent end or cancellation the session retains the detached row and its document listeners, and a later pointerup can arm click suppression on the rest of the app.
- evidence: read
- severity: low
- fix:
- size: function
- cause: untracked release session
- confidence: sure

## Box insertion paints a fill or stroke explicitly set to None
- where: apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx:49 (BoxInsert)
- scenario: Call the registered box insert with the documented InsertStyle value { fill: null, stroke: null }. Both nulls fall through to the preference colors. The InsertStyle contract assigns defaults only to omitted keys and defines null as no paint.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explicit None treated as a missing option
- confidence: sure

## Stencil arrow navigation runs backwards in right-to-left layouts
- where: apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx:70 (StencilPalette)
- scenario: With the editor under dir="rtl", focus the middle Step stencil and press Left. CSS places Risk to its left, but rowKey receives no direction and focuses Note on its right. Left should focus Risk.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inline direction omitted from keyboard navigation
- confidence: sure

## The color slider announces the original swatch throughout a drag
- where: apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx:25 (BoxColorSlider)
- scenario: Drag Start's color thumb from blue to yellow while inspecting its accessibility value. The Slider's internal edit moves the thumb and Stoat previews yellow on the box, but the explicit aria-valuetext keeps naming the stored blue until release. The spoken value should follow the previewed swatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: value text computed only from committed data
- confidence: sure

## Add chart accepts a hidden page as its destination
- where: apps/guide-stoat/src/steps/47-diagram/chart.ts:57 (canAddChart)
- scenario: Hide the current page from the Order panel and invoke Add chart while still viewing that page's bounds. Hidden pages remain in the placed-page list, so the command is enabled and adds an invisible chart underneath the hidden page. The command should refuse that destination as normal insertion does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: destination checked for locks but not visibility
- confidence: sure

## Auto layout reports an already arranged page even when it changes connector routes
- where: apps/guide-stoat/src/steps/47-diagram/autoLayout.ts:80 (autoLayout)
- scenario: Run Auto layout with boxes already in their planned positions and an eligible connector whose layout-owned ports or route need updating. applyLayout can write connector data and create an undo entry even when it returns zero moved boxes. The command reports "The page is already laid out", giving the same result as a run that changed nothing.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/47-diagram/commands.ts
- size: function
- cause: moved-node count used as the entire layout outcome
- confidence: sure

## Changing Start's color also resets its fill opacity
- where: apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx:42 (BoxColorSlider)
- scenario: Give Start a half-opacity solid fill in the Style inspector, then move Start's color slider to another swatch. Both the preview and commit use boxWithColor, which constructs a new fill containing only the selected RGB color. Start becomes fully opaque. This color-only control should keep the opacity, as the earlier large-document step's color slider does.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/47-diagram/edits.ts
- size: line
- cause: replacing the fill record instead of updating its color
- confidence: sure

## Files read

apps/guide-stoat/src/steps/47-diagram/BoxColorSlider.tsx
apps/guide-stoat/src/steps/47-diagram/BoxInsert.tsx
apps/guide-stoat/src/steps/47-diagram/Inspector.tsx
apps/guide-stoat/src/steps/47-diagram/Panels.tsx
apps/guide-stoat/src/steps/47-diagram/SelectionList.tsx
apps/guide-stoat/src/steps/47-diagram/StencilPalette.tsx
apps/guide-stoat/src/steps/47-diagram/Stoat.css
apps/guide-stoat/src/steps/47-diagram/Stoat.tsx
apps/guide-stoat/src/steps/47-diagram/StylePanel.tsx
apps/guide-stoat/src/steps/47-diagram/autoLayout.ts
apps/guide-stoat/src/steps/47-diagram/chart.ts
apps/guide-stoat/src/steps/47-diagram/clipboard.ts

<!-- done: 9 findings, files read: 12 -->
