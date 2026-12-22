## A second touch can replace the first cut drag's preview
- where: packages/ui/src/components/ItemList/cutDrag.tsx:39 (CutDragger)
- scenario: On a touch screen, drag one cut with a finger and a second cut with another finger. The dispatcher tracks runs by pointer, but each run writes the same active ref and preview. Ending either clears the preview and the active ref even while the other drag is still running.
- evidence: read
- severity: medium
- size: function
- cause: shared drag state without a pointer ownership guard
- confidence: sure

## Filtering away a dragged cut's row leaves its invisible drag live
- where: packages/ui/src/components/ItemList/cutDragSession.ts:59 (startCutDrag)
- scenario: Drag the cut above Sketch, then filter Sketch out while retaining its cut name as documented. The drag still holds the pointer because the name is in cuts. If Sketch returns before release, the same gesture can move the boundary again even though its target disappeared. A reorder that moves Sketch to the first row with minGroup 1 likewise leaves a drag whose separator no longer exists.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: liveness checks cut membership without checking whether the cut splits the rows
- confidence: sure

## Cut preview uses the old gap index after rows change under a stationary pointer
- where: packages/ui/src/components/ItemList/cutDragSession.ts:83 (startCutDrag)
- scenario: Drag a cut to the gap before Ink, then let the owner insert a row before that gap without moving the pointer. Sync reapplies the old numeric index, moving the preview one gap toward the beginning relative to the pointer's now-rendered row midpoints. Releasing in place can then move the preview again because release resamples the coordinates.
- evidence: read
- severity: medium
- size: function
- cause: sync reuses a gap from earlier geometry
- confidence: sure

## Keyboard edits on a previewed cut can apply a different move from the one shown
- where: packages/ui/src/components/ItemList/listCuts.tsx:120 (useListCuts)
- scenario: With a cut focused, drag it from gap 2 to gap 4 using touch while retaining keyboard focus. Press Down on the preview. The key computes gap 5 from the displayed value, but the owner still has gap 2. The key commits a three-gap jump from the owner's value. The keyboard path should either finish the pointer edit first or interpret the key from the controlled value consistently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/CutBar.tsx
- size: function
- cause: keyboard range and edited value come from different states
- confidence: likely

## A held grid loses the disabled state and its reason on the grid itself
- where: packages/ui/src/components/ItemList/ItemList.tsx:196 (ItemList)
- scenario: Render a disabled ItemList with trailing switches and a disabledReason. The nonempty grid root carries neither aria-disabled nor the reason's aria-describedby, although its rows carry both and the empty root supplies both. The computed hold should also be exposed on the nonempty container alongside any consumer description.
- evidence: read
- severity: low
- size: line
- cause: hold attributes omitted from nonempty root
- confidence: sure

## Horizontal drop indicator points to the opposite edge under CSS direction
- where: packages/ui/src/components/ItemList/ItemList.module.css:105 (horizontal drop seam)
- scenario: Put axis="x" inside a sidebar styled with direction: rtl, and pass a drop index before a row. Flex lays rows from right to left and keyboard code reads the computed RTL direction, but :dir(rtl) does not match CSS direction alone. The default shadow marks the left edge, while the before edge is on the right.
- evidence: read
- severity: medium
- size: function
- cause: drop styling uses document language direction instead of layout direction
- confidence: sure

## Empty lists omit their documented overlay
- where: packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)
- scenario: A caller supplies an overlay for an external drag and filters out the last row. The empty branch drops the overlay entirely, so the caller's drop affordance disappears precisely when the list is empty. The overlay is documented as container content.
- evidence: read
- severity: low
- size: line
- cause: early return bypasses overlay rendering
- confidence: sure

## Moving a cut can lose keyboard focus when the owner confirms the change asynchronously
- where: packages/ui/src/components/ItemList/listCuts.tsx:90 (useListCuts)
- scenario: A controlled list sets its cutBusy spinner while it saves a keyboard move and updates cuts on confirmation. The busy render consumes refocus before the requested cuts arrive. When confirmation moves the separator past a row and the browser drops focus, there is no pending focus restoration, so a repeated arrow key no longer reaches the separator.
- evidence: read
- severity: medium
- size: function
- cause: first render consumes pending focus even when the move has not landed
- confidence: sure

## Clicking a nested cut can activate its enclosing row
- where: packages/ui/src/components/ItemList/useRowInput.ts:94 (useRowInput)
- scenario: Put an editable ItemList in an outer row's label and click an inner separator without crossing the drag threshold. The separator has no click handler and role="separator" is outside the control-target selector. The event bubbles to the outer row, passes the containment check, and calls its onAction even though the click was on the inner list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/CutBar.tsx
- size: function
- cause: click ownership excludes editable separators
- confidence: sure

## A blank cut label changes the DOM separator but leaves its measurement unchanged
- where: packages/ui/src/components/ItemList/CutBar.tsx:63 (CutBar)
- scenario: A cutLabel callback formats two optional fields separated by a space and returns a single space when both fields are empty. CutBar creates an empty label box and a second line with extra gaps, and supplies the blank string as the accessible name. The shared measurement treats the label as absent. The DOM should use the same absent-label layout and the normal Cut name.
- evidence: read
- severity: low
- size: line
- cause: raw label truthiness disagrees with normalized measurement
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

<!-- done: 10 findings, files read: 14 -->
