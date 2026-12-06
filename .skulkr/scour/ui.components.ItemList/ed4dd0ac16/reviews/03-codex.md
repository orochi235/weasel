## Horizontal cut drags run backward in RTL lists
- where: packages/ui/src/components/ItemList/listCuts.tsx:134 (spans)
- scenario: In an RTL horizontal list with rows A through E and a cut above C, drag the cut toward the far left to place it above E → the pointer is before all row midpoints in physical X, so the code requests gap 0 and clamps it to gap 1 above B. Left Arrow on the same cut increases the gap as expected.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: physical X compared against logical gap order
- confidence: sure

## Releasing a cut drag can overwrite newer controlled cuts
- where: packages/ui/src/components/ItemList/cutDrag.tsx:75 (Dispatch action start)
- scenario: Start dragging a cut, then let a server refresh or another editor update a different cut before releasing → the commit emits a copy of the pre-drag array with just the dragged slot changed, restoring the other cut's old position. The edit should preserve the current positions of the other cuts.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: commit based on the pre-drag cuts snapshot
- confidence: sure

## A cut drag can still commit after the list becomes read-only or disabled
- where: packages/ui/src/components/ItemList/cutDrag.tsx:88 (Dispatch action finish)
- scenario: Start moving a cut and have the parent set readOnly while the pointer is held, such as when a save starts → the dispatcher remains mounted and release still calls onCutsChange even though the cut can no longer be moved under the current props.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: movability checked only at drag start
- confidence: sure

## Making cuts editable swallows ordinary row clicks
- where: packages/ui/src/components/ItemList/cutDrag.tsx:116 (Dispatch)
- scenario: Add editable cuts to a grid-mode list with onAction and trailing buttons, then click the label cell of a row → the pointer dispatcher captures on the list root because a gridcell is outside its control selector. The click targets the root, so the row's onClick and onAction are skipped. The cut hit test runs at action resolution and does not prevent capture. Listbox options are covered by the dispatcher's control selector.
- evidence: read
- severity: high
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts, packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts, packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx
- size: design
- cause: pointer capture before cut hit testing
- confidence: sure

## RTL grid arrows reverse direction when focus enters a row control
- where: packages/ui/src/components/ItemList/useRowInput.ts:80 (useRowInput)
- scenario: In an RTL horizontal grid, press Left on the middle row's label cell → focus moves to the next row on the left. Press Left from a trailing button on that same middle row → focus instead moves to the previous row on the right. Both should move left.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: control-to-row navigation hardcodes LTR
- confidence: sure

## A cuts-only list cannot create a cut by keyboard
- where: packages/ui/src/components/ItemList/ItemList.tsx:134 (ItemList)
- scenario: Render rows A, B and C with cuts=[] and onCutsChange, without selectionMode, onAction or trailing controls → the component uses static list mode, installs no row keyboard handler and gives no row a tab stop. Mod+Enter on B cannot create the first cut even though onCutsChange advertises that edit.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: row interactivity ignores the cut creation command
- confidence: sure

## The horizontal list draws reorder markers on the wrong edge
- where: packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop])
- scenario: Give a horizontal list dropIndex=1 with three rows → the marker is drawn over the second row instead of at the inline seam between the first and second rows. For a drop after the last row it is drawn below the last row, where horizontal overflow can clip it.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: drop shadow offsets hardcode the vertical axis
- confidence: sure

## A fixed cut blocks touch scrolling
- where: packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)
- scenario: In a scrollable panel with fixed cuts, begin a touch swipe on a cut's label or line → touch-action:none prevents the browser from panning even though the cut has no drag handler. A swipe there should scroll just as it does from the adjacent row. The same applies to read-only cuts.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: touch scrolling suppressed on nonmovable cuts
- confidence: sure

## Measuring a DOM ItemList ignores its cuts, group headers and horizontal direction
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)
- scenario: Measure and draw rows A, B and C with a labeled cut above B and renderGroup → measure reports just three row heights and two gaps, and gives B an offset that omits the cut and both headers. With axis="x", even an uncut list is measured as a column while draw renders a strip. Parents using the measured allocation and row positions get wrong bounds.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/rowList.ts
- size: design
- cause: measurement only models uncut vertical rows
- confidence: sure

## Cut and header keys collide with valid row IDs
- where: packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)
- scenario: Render rows with IDs "a", "cut:0" and "b" with cuts=["b"] → the returned flat sibling array contains both a row and a separator keyed "cut:0". Moving or removing that separator makes React reconcile duplicate keys, which can remount the row or produce missing or duplicated children. The same collision occurs for "head:0" when a group header is rendered.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: row IDs share a sibling key namespace with generated keys
- confidence: sure

## A rejected keyboard cut move leaves a pending focus request
- where: packages/ui/src/components/ItemList/listCuts.tsx:99 (onKey)
- scenario: Focus a cut and press ArrowDown while onCutsChange validates the move without rerendering the list. Tab away, then let a later refresh rerender the list → the layout effect focuses the old cut and steals focus from the current control. Focus repair should only follow an applied move while the cut owns focus.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: unbounded refocus request from an unapplied controlled edit
- confidence: sure

## An empty cut label leaves the interactive separator unnamed
- where: packages/ui/src/components/ItemList/CutBar.tsx:74 (CutBar)
- scenario: Return an empty string from cutLabel for an unlabeled group → the visible label is omitted, but aria-label is set to an empty string instead of the default name. The resulting focusable separator has no accessible name.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: inconsistent empty-label fallback
- confidence: sure

## Cut dragging maps live row positions to the pre-drag row order
- where: packages/ui/src/components/ItemList/cutDrag.tsx:81 (Dispatch action follow)
- scenario: Start dragging a cut above D in [A, B, C, D, E, F], then insert X at the beginning and release between B and C → the live row boxes produce gap 3, which the snapshot resolves to D, leaving the cut where it was. Gap 3 in the displayed list names C and should put the cut above C.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: live row geometry indexed against stale IDs
- confidence: sure

## Cut drag hit testing fails inside a shadow root
- where: packages/ui/src/components/ItemList/cutDrag.tsx:48 (slotAt)
- scenario: Mount an editable ItemList inside an open shadow root and drag a cut → document.elementFromPoint returns the shadow host instead of the internal cut and the action rejects the press. The cut should be draggable inside the shadow root, as it is when mounted directly in the document.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: hit testing uses the owner document across a shadow boundary
- confidence: sure

## A group header's local state follows its ordinal instead of its group
- where: packages/ui/src/components/ItemList/listCuts.tsx:127 (before)
- scenario: Render a header with a local disclosure toggle for each group, expand the header for the group starting at E, then insert a cut above C ahead of E → React reuses E's old header instance for the group starting at C, showing C expanded and resetting E. E's header should keep its local state when another group is inserted.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: header identity keyed by group index
- confidence: sure

## Interactive cuts sit outside the declared accessibility structure of a grid
- where: packages/ui/src/components/ItemList/ItemList.tsx:203 (ItemList)
- scenario: Render a list with trailing buttons and editable cuts → Tab can focus a separator that is a direct child of the grid, outside any row or gridcell. Grid navigation in assistive technology has no cell for that control. The separator needs a valid place in the accessibility structure while retaining its keyboard operation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx, packages/ui/src/components/ItemList/CutBar.tsx
- size: design
- cause: one separator structure inserted into every container role
- confidence: likely

## Files read

packages/ui/src/components/ItemList/CutBar.module.css
packages/ui/src/components/ItemList/CutBar.tsx
packages/ui/src/components/ItemList/ItemList.cuts.stories.tsx
packages/ui/src/components/ItemList/ItemList.module.css
packages/ui/src/components/ItemList/ItemList.stories.module.css
packages/ui/src/components/ItemList/ItemList.stories.tsx
packages/ui/src/components/ItemList/ItemList.tsx
packages/ui/src/components/ItemList/cutDrag.tsx
packages/ui/src/components/ItemList/domItemList.tsx
packages/ui/src/components/ItemList/index.ts
packages/ui/src/components/ItemList/listCuts.tsx
packages/ui/src/components/ItemList/useRowInput.ts

<!-- done: 16 findings, files read: 12 -->
