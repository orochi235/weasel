## Horizontal lists draw the drop indicator on a horizontal edge
- where: packages/ui/src/components/ItemList/ItemList.module.css:94 (.row[data-drop])
- scenario: Render an axis="x" list with dropIndex={1} → the indicator runs along the top of the second row instead of marking the gap between the first and second rows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: vertical-only shadow offsets
- confidence: sure

## Right-to-left cut drags calculate the gap from the wrong end
- where: packages/ui/src/components/ItemList/listCuts.tsx:134 (useListCuts)
- scenario: In an RTL horizontal list with four rows and a cut before the third, drag to the far left → all row centers have larger x coordinates, so the pointer requests gap 0 and moves the cut toward the first rows on the right. The pointer and the cut's direction-aware arrow keys should agree about row order.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: physical x used as a logical inline coordinate
- confidence: sure

## A cut drag can commit after the list becomes read-only or disabled
- where: packages/ui/src/components/ItemList/cutDrag.tsx:105 (Dispatch)
- scenario: Start moving a cut, then set readOnly while the pointer is down → subsequent moves still preview changes and pointer release calls onCutsChange, even though keyboard edits are already refused.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold checked only at drag start
- confidence: sure

## A cut drag overwrites controlled edits made while the pointer is down
- where: packages/ui/src/components/ItemList/cutDrag.tsx:75 (Dispatch)
- scenario: Begin dragging one cut, then receive a controlled update that removes another cut, such as an undo or a server update → preview continues drawing the removed cut, and release publishes the old array with just the dragged slot changed, reviving the removed cut.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/listCuts.tsx
- size: function
- cause: drag snapshots controlled cuts without invalidation
- confidence: sure

## Horizontal RTL arrows reverse direction when focus enters a trailing control
- where: packages/ui/src/components/ItemList/useRowInput.ts:80 (useRowInput)
- scenario: In an RTL horizontal list with focus on the middle row's trailing button, press Left → focus moves to the previous row on the right. From that row's label cell, the same key follows RTL order and moves left.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: control key fallback hard-codes LTR order
- confidence: sure

## Mod+Enter cannot add cuts to an otherwise passive list
- where: packages/ui/src/components/ItemList/ItemList.tsx:133 (ItemList)
- scenario: Supply rows and onCutsChange with no selectionMode, onAction, or trailing controls → rows cannot take keyboard focus or route Mod+Enter to the cut handler, so a list with no existing cuts cannot create its first cut through the documented shortcut.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row interactivity ignores cut editing
- confidence: sure

## The DOM measure contract omits rendered cuts and group headers
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)
- scenario: Measure a three-row list with a visible cut before row two and a renderGroup header → measurement puts row two one row height plus one gap below the first, but drawing inserts a cut and header there. A consumer using the measured height or row rectangles gets stale geometry.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/rowList.ts
- size: design
- cause: measured face contains rows only
- confidence: sure

## Horizontal drawing still uses vertical row rectangles in DOM measurement
- where: packages/ui/src/components/ItemList/domItemList.tsx:35 (domItemList.measure)
- scenario: Measure a two-row list with axis="x" and no cuts → the result gives both rows x=0 at different y coordinates and reports two rows' worth of height, while draw places the rows side by side.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/rowList.ts
- size: design
- cause: axis omitted from measured face
- confidence: sure

## Fixed and held cuts block touch scrolling
- where: packages/ui/src/components/ItemList/CutBar.module.css:14 (.cut)
- scenario: On a touch device, swipe a scrollable list starting on a cut supplied without onCutsChange → touch-action:none prevents scrolling even though there is no cut drag to consume the gesture. Read-only and disabled cuts have the same dead area.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: touch suppression applied to every cut
- confidence: sure

## Deleting a cut during its drag can report no deletion and then commit a move
- where: packages/ui/src/components/ItemList/listCuts.tsx:90 (useListCuts)
- scenario: Focus the cut before B, drag it to C, then press Delete while holding the mouse → the handler tries to remove C from the controlled array containing B and sends an unchanged copy. Releasing the pointer then commits the cut before C. Delete should either delete the active cut or be ignored during the drag without emitting a change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/ItemList/cutDrag.tsx
- size: function
- cause: keyboard edits mix preview identity with committed cuts
- confidence: sure

## Row IDs can collide with cut and group header keys
- where: packages/ui/src/components/ItemList/ItemList.tsx:205 (ItemList)
- scenario: Use distinct row IDs A and cut:0, with a cut before cut:0 → the cut and the second row become siblings with the same React key. Moving the cut then reconciles an ambiguous sibling list, so the keyed identity that preserves focus and row state is no longer guaranteed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared sibling key namespace
- confidence: sure

## Supplying a class through containerProps or rowProps removes the list's own styling
- where: packages/ui/src/components/ItemList/ItemList.tsx:186 (ItemList)
- scenario: Add containerProps.className for a test hook or product-specific class → it overwrites the list's CSS Module class and removes flex layout, horizontal overflow, and axis styling. Likewise, rowProps.className overwrites the row class and removes its selection and drag feedback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: native props spread after computed className
- confidence: sure

## Empty lists discard the caller's accessible description
- where: packages/ui/src/components/ItemList/ItemList.tsx:174 (ItemList)
- scenario: Supply containerProps with aria-describedby pointing to instructions → the description is present for a populated list, but when filtering removes the last row the empty branch overwrites it with undefined unless there is a hold reason. The empty list should retain its caller-supplied description.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hold attributes replace container description
- confidence: sure

## Unlabeled fixed cuts disappear in forced-colors mode
- where: packages/ui/src/components/ItemList/CutBar.module.css:51 (.line)
- scenario: Enable forced colors and render cuts without onCutsChange or cutLabel → each bar consists visually of spans whose background is forced to the canvas color. With no label or grip, the separator becomes a blank gap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: separator drawn only with a forced background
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

<!-- done: 14 findings, files read: 12 -->
