## Horizontal lists draw the drop seam on the wrong edge
- where: packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop])
- scenario: Show dropIndex between two rows with axis="x" → the seam is painted above the following row instead of between the rows. In RTL the leading and trailing edges should reverse.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: vertical-only shadow offsets
- confidence: sure

## Static cuts block native touch scrolling
- where: packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)
- scenario: Start a horizontal swipe on a fixed separator in an overflowing horizontal list → touch-action: none prevents native scrolling even though the cut has no drag handler. The swipe should scroll the list.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch suppression applied to all cuts
- confidence: sure

## Dragging a horizontal cut in RTL reads the wrong gap
- where: packages/ui/src/components/ItemList/listCuts.tsx:134 (useListCuts)
- scenario: In a right-to-left horizontal list with four rows, drag the cut between rows 2 and 3 toward row 4 at the left → the gap count decreases and the cut moves toward row 1 at the right. Pointer movement should agree with the cut's RTL arrow handling.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: physical x coordinates counted in logical row order
- confidence: sure

## RTL arrows on grid controls move to the opposite row
- where: packages/ui/src/components/ItemList/useRowInput.ts:79 (useRowInput)
- scenario: In an RTL horizontal grid, enter the second row's trailing button with Down and then press Left → focus moves to the first row on the right. Left from the label cell correctly moves to the third row on the left.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: control navigation assumes LTR
- confidence: sure

## Editable cuts alone do not make rows keyboard reachable
- where: packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)
- scenario: Render rows with cuts and onCutsChange, with no row selection, onAction, or trailing controls → existing bars can be edited, but no row has a keyboard target or the Mod+Enter handler. A user cannot create a cut using the documented shortcut, even with no existing cuts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row interactivity ignores cut creation
- confidence: sure

## Deleting a cut can drop keyboard focus out of the list
- where: packages/ui/src/components/ItemList/listCuts.tsx:95 (useListCuts)
- scenario: On a list with editable cuts and otherwise plain rows, Tab to a cut and press Delete → its bar disappears, and focus falls back to the document because there is no registered target for the row below it. Focus should follow the deletion to a reachable target in the list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: removal fallback assumes an interactive row
- confidence: sure

## A cut drag can commit after the list becomes read-only
- where: packages/ui/src/components/ItemList/cutDrag.tsx:92 (Dispatch)
- scenario: Start dragging a cut, then let a permission update set readOnly before pointerup → the active drag keeps previewing and calls onCutsChange on release. A held list should cancel that edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: movable gate only checked at press
- confidence: sure

## A cut drag overwrites controlled cuts updated during the drag
- where: packages/ui/src/components/ItemList/cutDrag.tsx:75 (Dispatch)
- scenario: Start dragging the cut at B in [B, E] and let an external update add G before release → the commit is built from the press-time [B, E] and silently drops G. The drag should preserve the intervening change or cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale controlled snapshot committed wholesale
- confidence: sure

## DOM measurement omits cuts and group headers
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)
- scenario: Measure a three-row column with a labeled separator and group headers, then draw it through the same adapter → measurement budgets only rows and their gaps even though drawing adds separator and header boxes. A layout sized to the measured height will overflow or clip.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement face has no group chrome
- confidence: sure

## DOM measurement treats a horizontal list as a column
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)
- scenario: Measure and draw three equal-height rows with axis="x" → the adapter reports the height of three stacked rows while drawing one row high. The measurement should follow the requested axis.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: axis omitted from measured layout
- confidence: sure

## A nested fixed cut can drag an outer list's cut
- where: packages/ui/src/components/ItemList/cutDrag.tsx:49 (slotAt)
- scenario: Render a grouped inner ItemList in an outer ItemList's group header, with slot 0 present in both and the inner cut fixed → dragging the inner separator moves the outer separator. The outer hit test accepts any descendant bar with a matching slot, even one owned by the inner list.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: containment check has no list ownership boundary
- confidence: sure

## Escape in an iframe fails to cancel a cut drag
- where: packages/ui/src/components/ItemList/cutDrag.tsx:101 (Dispatch)
- scenario: Portal a list into a same-origin iframe from the parent React host, drag a cut, and press Escape in the iframe → keydown stays inside the iframe, while the cancel listener is on the parent window. Releasing the pointer can commit the edit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Escape listener uses the global window
- confidence: sure

## A rejected keyboard edit can steal focus on a later render
- where: packages/ui/src/components/ItemList/listCuts.tsx:99 (useListCuts)
- scenario: Press an arrow on a cut while the controlled onCutsChange rejects the update without rendering, then Tab away and trigger an unrelated render → the pending refocus moves focus back to the cut. The repair should apply only to the edit that displaced focus.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending refocus has no expiry or update check
- confidence: sure

## Row IDs can collide with the list's separator and header keys
- where: packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)
- scenario: Give a row the ID "cut:0" while drawing the first cut, or "head:0" while rendering group headers → the flattened siblings contain duplicate React keys. A cut move or row reorder can then reconcile against the wrong sibling, losing focus or retaining stale nodes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/ItemList/listCuts.tsx
- size: line
- cause: synthetic keys share arbitrary row ID namespace
- confidence: sure

## Holding a row description drops the consumer's description
- where: packages/ui/src/components/ItemList/ItemList.tsx:225 (ItemList)
- scenario: Pass aria-describedby through rowProps for a listbox option → even when the list is enabled, spreading rowHold last replaces the supplied ID with undefined. When there is a hold reason, both descriptions should be available.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hold attributes overwrite consumer descriptions
- confidence: sure

## A conditional trailing control can turn a listbox into a grid without rendering a control
- where: packages/ui/src/components/ItemList/ItemList.tsx:132 (ItemList)
- scenario: Use trailing={showControls && <Button />} on selectable rows with showControls false → React renders no buttons, but false passes the non-null test and the component changes from options to grid rows with empty control cells. Rows with no rendered controls should keep listbox semantics.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/domItemList.tsx
- size: function
- cause: non-null React nodes treated as rendered controls
- confidence: sure

## Fixed cuts disappear in forced-colors mode
- where: packages/ui/src/components/ItemList/CutBar.module.css:54 (.line)
- scenario: Enable Windows high contrast and render an unlabeled fixed cut → the browser forces the line's background to Canvas, and the cut has no grip or text, leaving only a blank gap. The cut should retain a visible separator stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: separator drawn only with a forced background fill
- confidence: sure

## Forced colors hide the reorder drop seam
- where: packages/ui/src/components/ItemList/ItemList.module.css:95 (.row[data-drop])
- scenario: Drag a row toward an unselected target in forced-colors mode → the browser suppresses the target's box shadow, so the insertion position disappears. The seam should remain visible in high contrast.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop feedback depends entirely on box-shadow
- confidence: sure

## An empty cut label leaves a focusable separator unnamed
- where: packages/ui/src/components/ItemList/CutBar.tsx:74 (CutBar)
- scenario: Return an empty string from cutLabel while waiting for the group's title → the visible label is omitted, but aria-label is empty and the generic Cut name is skipped. The editable separator should retain its fallback name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label fallback and rendering use different emptiness checks
- confidence: sure

## Clicks in portaled trailing controls activate the row
- where: packages/ui/src/components/ItemList/useRowInput.ts:92 (useRowInput)
- scenario: Put a menu trigger in trailing that portals its menu to document.body, then click a menu item without preventing default → React bubbles the click through the row, but the DOM containment check cannot identify the portaled item as within that row, so onAction fires. Clicking a trailing menu should leave row selection alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM containment used for a React-bubbled event
- confidence: sure

## A disabled grid can retain a tab stop on the row itself
- where: packages/ui/src/components/ItemList/ItemList.tsx:219 (ItemList)
- scenario: A consumer gives a grid row rowProps.tabIndex=0, then disables the list without a reason → the label cell leaves the tab order, but the row's own tabindex stays at 0. The entire disabled list should leave the tab order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: supplied row tabindex bypasses hold reachability
- confidence: sure

## Empty lists drop the consumer's accessible description
- where: packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)
- scenario: Provide containerProps with aria-describedby pointing at usage instructions, then filter the rows to zero → the empty branch overwrites the description with the hold description or undefined. The same container description should survive filtering.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty-branch hold attribute overwrites container props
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
packages/ui/src/components/ItemList/domItemList.tsx
packages/ui/src/components/ItemList/index.ts
packages/ui/src/components/ItemList/listCuts.tsx
packages/ui/src/components/ItemList/useRowInput.ts

<!-- done: 22 findings, files read: 12 -->
