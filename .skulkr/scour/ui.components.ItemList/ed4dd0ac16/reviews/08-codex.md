## Moving a cut to or from the list end remounts its group header
- where: packages/ui/src/components/ItemList/ItemList.tsx:243 (ItemList)
- scenario: Set minGroup={0} and render a header with an input using renderGroup. Move the last cut from above the last row to LIST_END, or back again. The header moves between the flatMap child array and a separate JSX child array, so React remounts it despite its stable key and discards its local state.
- evidence: read
- severity: medium
- size: function
- cause: terminal parts have a separate reconciliation scope
- confidence: sure

## An inner list's trailing cell intercepts the outer list's control lookup
- where: packages/ui/src/components/ItemList/ItemList.tsx:282 (useUntabbedTrailing)
- where: packages/ui/src/components/ItemList/useRowInput.ts:71 (useRowInput)
- scenario: Render a nested list with trailing controls inside a grid row's label and give that outer row a trailing button of its own. The first descendant matching the trailing class belongs to the inner list. The outer button stays in the ordinary tab order, and the arrow from the outer label walks the inner controls instead of reaching that button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx, packages/ui/src/components/ItemList/useRowInput.ts
- size: line
- cause: descendant query crosses nested list boundaries
- confidence: sure

## An intervening render drops focus restoration for a pending keyboard cut move
- where: packages/ui/src/components/ItemList/listCuts.tsx:92 (useListCuts)
- scenario: In CutAtEnd, use a controlled onCutsChange that sets the cutBusy spinner while it waits to confirm the edit. Tab to the end cut and press Home. The busy render clears refocus while the old cuts are still present. The later confirmation moves the cut into the row array and unmounts its focused node, leaving focus on the page body.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: pending focus request consumed before its edit is rendered
- confidence: sure

## Removing the source row leaves the cut drag live
- where: packages/ui/src/components/ItemList/cutDrag.tsx:63 (CutDragger)
- scenario: Start dragging a cut named after a row, then filter that row out while keeping its cut name in the controlled array as documented. The source bar disappears but the session still passes live and keeps the pointer. If the filter is cleared before release, the old session can move and commit that cut. The drag should end when its source stops being a displayed cut.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/cutDragSession.ts
- size: function
- cause: liveness checks the stored name alone
- confidence: sure

## A stationary drag preview keeps an obsolete gap after rows change
- where: packages/ui/src/components/ItemList/cutDragSession.ts:82 (startCutDrag)
- scenario: Drag a cut down past several rows and hold the pointer still. Insert a row above the hovered gap while keeping the source cut and enough room to move. The layout effect calls sync, which uses the original numerical gap with the new rows and previews a cut one row early. Releasing at the same client point remeasures the new spans and can commit a different gap than the preview showed.
- evidence: read
- severity: medium
- size: function
- cause: sync reuses a gap index computed against an old row layout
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
<!-- done: 5 findings, files read: 14 -->
