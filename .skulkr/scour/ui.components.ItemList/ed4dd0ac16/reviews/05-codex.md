## Horizontal cut dragging runs backward in RTL
- where: packages/ui/src/components/ItemList/cutDrag.tsx:81 (follow)
- scenario: In a right-to-left list of five rows, drag a cut one gap left from gap 2. Counting midpoints physically to the left yields gap 2 instead of logical gap 3. Dragging farther left sends the cut toward the right, although the cut's Left key moves toward the left.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: physical midpoint count used as logical gap
- confidence: sure

## A drag release can overwrite cuts updated during the drag
- where: packages/ui/src/components/ItemList/cutDrag.tsx:75 (Dispatch)
- scenario: Start moving one cut in a controlled list, then have an async update move a different cut. Releasing publishes a copy of the original cuts with only the dragged slot modified, undoing the async update. An intervening row reorder likewise leaves the drag mapping live coordinates to old row ids.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: start-time model committed against live layout
- confidence: sure

## A list can drag its own cut from a nested list's fixed cut
- where: packages/ui/src/components/ItemList/cutDrag.tsx:48 (slotAt)
- scenario: Render a nested ItemList with a fixed cut in an outer row's label. Drag its slot-0 bar while the outer list has an editable slot 0. The inner list has no cut dispatcher, and the outer hit test accepts the descendant bar and moves the unrelated outer cut.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/ItemList.tsx
- size: function
- cause: descendant cut slots lack an ownership check
- confidence: likely

## Fixed cut bars block touch scrolling
- where: packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)
- scenario: Start a swipe on a fixed or held cut inside a scrollable panel. The bar suppresses native panning despite having no move action available.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch-action applied to every cut
- confidence: sure

## Row ids can collide with cut and group header keys
- where: packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)
- scenario: A row with id cut:0 shares its React sibling key with the first cut. Moving the cut across that row gives reconciliation duplicate keys, so React can lose or duplicate children instead of preserving the row and bar independently. A row named head:0 similarly collides with a group head.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: raw row keys share generated key namespace
- confidence: sure

## Editable cuts in a plain list can move or disappear but cannot be added by keyboard
- where: packages/ui/src/components/ItemList/ItemList.tsx:213 (ItemList)
- scenario: Pass static rows and onCutsChange without onAction, selectionMode, or trailing controls. A cut is tabbable and Delete removes it, but the rows have no built-in focus target or key handler, so Mod+Enter cannot add it back. Deleting the focused bar also drops focus because focusRow has no registered target.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx
- size: design
- cause: cut editing enabled independently of row keyboard infrastructure
- confidence: sure

## RTL grid controls reverse the row navigation direction
- where: packages/ui/src/components/ItemList/useRowInput.ts:80 (useRowInput)
- scenario: In a horizontal RTL grid, ArrowLeft on a row label moves to the next logical row on the left. Move down into a trailing button and press ArrowLeft. The same key decrements the index, moving right or stopping prematurely.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: trailing-cell fallback ignores inline direction
- confidence: sure

## Measured grouped lists omit the space occupied by cuts and heads
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList)
- scenario: Measure a vertical ItemList with a cut and group headers, then draw it under the measured height. The measure sees only row labels and slots, while draw adds a cut and header boxes. A host positioning its next item at the measured bottom overlaps the drawn list.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: measurement model omits rendered group chrome
- confidence: sure

## A cut drag still writes after the list becomes held
- where: packages/ui/src/components/ItemList/cutDrag.tsx:92 (finish)
- scenario: Start a cut drag while enabled, then have an async operation set readOnly or disabled before pointerup. The preview still moves and releasing calls onCutsChange while editing is forbidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold checked only at drag start
- confidence: sure

## A rejected cut edit can steal focus on a later render
- where: packages/ui/src/components/ItemList/listCuts.tsx:75 (useListCuts)
- scenario: Press an arrow on a cut whose controlled change is rejected without a render. Tab away, then let another update render the list. The pending slot is still set, so the layout effect pulls focus back to the old cut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded refocus request does not check focus or whether the move landed
- confidence: sure

## Horizontal drop feedback marks the top or bottom of a row
- where: packages/ui/src/components/ItemList/ItemList.module.css:95 (data-drop rules)
- scenario: Feed a horizontal ItemList a dropIndex between two adjacent rows. The shadow is drawn above the following row instead of in the gap beside it, so feedback points outside the insertion boundary. The same issue occurs at the final insertion slot.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop seam hard-coded to vertical offsets
- confidence: sure

## The DOM adapter measures horizontal rows as a vertical stack
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList)
- scenario: Measure a two-row axis="x" list without cuts and draw it in a wide enough container. The result gives the second row a positive y offset and reports two rows' height, although both drawn rows share the same y.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: axis omitted from measurement
- confidence: sure

## A cut inside a shadow root cannot be picked for dragging
- where: packages/ui/src/components/ItemList/cutDrag.tsx:48 (slotAt)
- scenario: Mount the list inside a web component's shadow root. Pointer input reaches its list, but ownerDocument.elementFromPoint returns the shadow host. The cut hit test fails, leaving only keyboard cut editing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit testing starts outside the list's root tree
- confidence: sure

## Focusable cut bars are embedded in a listbox's option collection
- where: packages/ui/src/components/ItemList/ItemList.tsx:202 (ItemList)
- scenario: Enable cuts on a selectable list and tab to one with a screen reader. The DOM presents a focusable separator as an owned child of a listbox, whose owned collection is options or groups of options. Assistive technology can omit the separator or fail to convey its controls as a separate widget.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx, packages/ui/src/components/ItemList/CutBar.tsx
- size: design
- cause: independent cut controls share the composite's option hierarchy
- confidence: likely

## Escape in an iframe fails to cancel a cut drag
- where: packages/ui/src/components/ItemList/cutDrag.tsx:101 (Dispatch)
- scenario: A parent React app portals the list into a same-origin iframe. Start dragging in the iframe and press Escape there. The listener is attached to the parent window, so the iframe key event never reaches it and releasing commits the move.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ambient window used for a surface in another document
- confidence: sure

## A read-only cut is announced as adjustable
- where: packages/ui/src/components/ItemList/CutBar.tsx:73 (CutBar)
- scenario: Tab to a cut in a read-only list that has onCutsChange. It exposes a focusable separator with range values and no aria-disabled state, but all move and delete keys are ignored. The accessibility tree provides no state distinguishing it from an editable separator.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx
- size: line
- cause: adjustable semantics follow callback presence instead of effective hold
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

<!-- done: 16 findings, files read: 12 -->
