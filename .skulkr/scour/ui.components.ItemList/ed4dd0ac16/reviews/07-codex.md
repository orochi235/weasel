## Horizontal drop indicators disappear at the outer edges
- where: packages/ui/src/components/ItemList/ItemList.module.css:103 (horizontal drop seam)
- scenario: Set axis="x" and dropIndex=0 on a strip without an overlay or leading cut. The first row starts at the scroll container's inline edge, so its outward-facing shadow is clipped by overflow-x:auto and the insertion seam is invisible. The same applies at the trailing edge when content reaches the scroll boundary.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.module.css
- size: line
- cause: drop seam drawn outside the scrollport
- confidence: sure

## A list configured only for keyboard reordering has no keyboard entry point
- where: packages/ui/src/components/ItemList/ItemList.tsx:136 (ItemList)
- scenario: Pass rows and the documented useReorderDragList nudge callback without selectionMode or onAction. The list chooses static list mode, with neither the row focus target nor the composed key handler, so Alt+Down cannot reorder the rows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: line
- cause: list mode ignores onNudge
- confidence: sure

## Appearance of the first fixed cut can eject keyboard focus from its row
- where: packages/ui/src/components/ItemList/ItemList.tsx:237 (ItemList)
- scenario: Focus a selected option in a list with selectionMode and no trailing controls. The owner adds a fixed cut while that row survives. The list becomes a grid and the focused row loses its tabIndex and transfers the focus target to a new cell, but the surviving row ID does not trigger removed-row focus recovery. Keyboard input no longer reaches the row navigation target until the user focuses the list again.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: focus target changes without focus transfer
- confidence: sure

## An intermediate busy render discards focus restoration for an accepted key move
- where: packages/ui/src/components/ItemList/listCuts.tsx:92 (useListCuts)
- scenario: Press End on an editable cut and let onCutsChange set cutBusy while awaiting confirmation. The busy render still has the original cuts and clears the pending focus before comparing the arrays. When the confirmed order renders and the bar moves through the DOM, the list cannot restore its lost focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx
- size: function
- cause: pending focus cleared on the first render regardless of confirmation
- confidence: sure

## A drag preview keeps an obsolete numeric gap after rows change
- where: packages/ui/src/components/ItemList/cutDragSession.ts:82 (startCutDrag.sync)
- scenario: While dragging a cut above a row, have the owner insert a row ahead of it without moving the pointer. The layout effect re-runs sync, which clamps and reuses the last gap index against the longer row array. The preview moves to a different row even when the new row geometry places the pointer in another gap. The release remeasures and can commit a different cut from the stationary preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDragSession.ts
- size: function
- cause: stores a gap index instead of the last pointer position
- confidence: sure

## A vertical list's rotated grip occupies the wrong layout box
- where: packages/ui/src/components/ItemList/CutBar.module.css:52 (.grip)
- scenario: Render an editable vertical list with an unlabeled cut and standard tokens. The SVG lays out as 5 px wide and 10 px tall, then rotation paints it 10 px wide and 5 px tall. The DOM reserves a 10 px cut height while shared measurement accounts for the rotated 5 px thickness and applies a 9 px minimum. Measured positions drift by one pixel per cut, and the measured line starts after a 10 px grip instead of the DOM's 5 px layout box.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/CutBar.module.css, packages/ui/src/components/ItemList/CutBar.tsx
- size: function
- cause: transform rotates paint without rotating the flex item dimensions
- confidence: sure

## Explicit line breaks in an empty message disappear during measurement
- where: packages/ui/src/components/ItemList/domItemList.tsx:36 (itemListFaceOf)
- scenario: With no rows and enough width for both phrases, pass `<>No layers<br />Try another filter</>` as the empty message. The DOM draws two lines while nodeText concatenates the phrases and shared measurement reserves one line.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/domItemList.tsx
- size: design
- cause: empty-state measurement flattens explicit line breaks without a size override
- confidence: sure

## Files read

packages/ui/src/components/ItemList/CutBar.module.css
packages/ui/src/components/ItemList/CutBar.tsx
packages/ui/src/components/ItemList/ItemList.cuts.stories.tsx
packages/ui/src/components/ItemList/ItemList.module.css
packages/ui/src/components/ItemList/ItemList.stories.module.css
packages/ui/src/components/ItemList/ItemList.stories.tsx
packages/ui/src/components/ItemList/ItemList.tsx
packages/ui/src/components/ItemList/cutDrag.tsx
packages/ui/src/components/ItemList/cutDragSession.ts
packages/ui/src/components/ItemList/cutKeys.ts
packages/ui/src/components/ItemList/domItemList.tsx
packages/ui/src/components/ItemList/index.ts
packages/ui/src/components/ItemList/listCuts.tsx
packages/ui/src/components/ItemList/useRowInput.ts

<!-- done: 7 findings, files read: 14 -->
