## The Multiple selection story can only select one row
- where: packages/hud/src/widgets/list/ListWidget.stories.tsx:25 (ListWidget)
- scenario: Set the story to Multiple and activate Sketch and then Ink. The shared model replaces the one selected ID, so both lists announce multiple selection while the story offers no way to select more than one row.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single-ID selection state shared by all modes
- confidence: sure

## Clicking an editable cut can keep the keyboard focus ring visible
- where: packages/hud/src/widgets/list/list.ts:121 (routePointer)
- scenario: Navigate to a row with an arrow key, then click a cut. The pointer focus path clears the HUD's focus-visible flag, but the cut claims down before row navigation clears its keyboard flag. The cut gets the keyboard-only ring on a mouse click.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: pointer modality reset only on row presses
- confidence: sure

## Home and End can leave their target offscreen
- where: packages/hud/src/widgets/list/listReveal.ts:59 (createListReveal)
- scenario: Focus the first row of a short scrolling list, wheel down until it disappears, then press Home. Navigation handles Home and still targets the first row, but the reveal compares identical target snapshots and leaves the first row offscreen. End has the symmetric failure after wheeling away from the last row.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: reveal gated on target change even for explicit keyboard navigation
- confidence: sure

## A drag can commit a different cut from the preview when group heads wrap
- where: packages/hud/src/widgets/list/listCuts.ts:188 (createListCuts)
- scenario: Put a cut before C with a short first-group head for A and B and a multiline head once C joins that group. Make it long enough to move C's midpoint down even after the cut and the second head leave the space above C. Drag to just below C's original midpoint. The drag computes the gap from the already-previewed row positions, so moving the cut below C pushes C's midpoint below the pointer and the next sync moves the cut back above C. Release does additional placement passes and can commit below C while the last drawn preview was above it.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listView.ts, packages/hud/src/widgets/list/cutDragSlot.ts
- size: design
- cause: preview geometry fed back into drop placement
- confidence: sure

## RTL geometry does not set the button label's paragraph direction
- where: packages/hud/src/widgets/button.ts:122 (hudButton.draw)
- scenario: Draw a button labeled “Export!” in an RTL HUD. The label is placed on the RTL side of its part, but its text command infers an LTR paragraph from the first strong character. The trailing exclamation mark is placed on the right, unlike the matched DOM button in RTL.
- evidence: read
- severity: low
- fix:
- size: line
- cause: direction used for placement only
- confidence: sure

## RTL list text uses inferred paragraph direction
- where: packages/hud/src/widgets/list/drawList.ts:120 (hudItemList.draw)
- scenario: Draw a row, group head, empty message, or cut label such as “Notes!” inside an RTL HUD. The widget mirrors the layout but lets text infer LTR from the first strong character. The punctuation stays at the right instead of following the inherited RTL paragraph direction used by ItemList.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/drawCuts.ts
- size: function
- cause: direction used for layout only
- confidence: sure

## Releasing a cut can discard a visible drop after a small reversal
- where: packages/hud/src/widgets/list/cutDragSlot.ts:55 (createCutDragSlot.release)
- scenario: With a regular column and a cut before C, drag below C's midpoint to preview a cut after C. C shifts up by the height of the bar and its gap. Bring the pointer back between C's new and old midpoints, so the preview still shows the cut after C, and release there. The final follow still shows the cut after C, but commit sets the drag over before reading row spans. The slot then exposes the owner layout, whose old C midpoint makes the drop a no-op.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listCuts.ts, packages/ui-logic/src/cutDrag.ts
- size: function
- cause: commit remeasures after hiding the preview
- confidence: sure

## Typeahead can miss the start of the displayed label
- where: packages/hud/src/widgets/list/listNav.ts:99 (createListNav.key)
- scenario: A row label comes from an indented multiline string starting with a line break and spaces before “Sketch”. The shared row layout displays “Sketch”, but typing S compares against the original whitespace-prefixed label and misses it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: typeahead skips the display label's whitespace normalization
- confidence: sure

## A focused empty list omits its empty message from the accessibility tree
- where: packages/hud/src/widgets/list/list.ts:105 (listTree)
- scenario: Focus a selectable list with no rows and empty text “No matching layers”. The canvas draws the message, but the mirror contains only an empty listbox or grid with the list's name. Assistive tech has no node for the message, unlike the DOM ItemList's empty group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: accessibility children built solely from rows, cuts, and heads
- confidence: sure

## A busy cut is exposed to assistive technology as idle
- where: packages/hud/src/widgets/list/listCuts.ts:287 (createListCuts.node)
- scenario: While saving a cut move, return true from cutBusy and focus the cut. The canvas shows its spinner, but the separator in the accessibility tree carries no busy state. The DOM CutBar exposes the same status with aria-busy.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: design
- cause: busy state limited to the drawing layout
- confidence: sure

## A horizontally overflowing swatch can paint outside the list
- where: packages/hud/src/widgets/list/drawList.ts:69 (drawnRects)
- scenario: Shrink a list with a color swatch to a 16 px compact strip while letting its height fit. The swatch still has its 12 px square and starts after the default horizontal row padding, so its ink can cross the edge. The overflow check includes the row rect and skips the swatch rect and stroke, so it emits no clip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clip decision omits leading decoration
- confidence: sure

## A scrollable HUD list swallows horizontal trackpad gestures
- where: packages/hud/src/widgets/list/list.ts:176 (createList.claims)
- scenario: Over a short list with more rows below, swipe sideways on a trackpad with deltaX nonzero and deltaY zero. The list claims the wheel and its handler returns without scrolling. The canvas's horizontal wheel pan receives nothing even though the list has no horizontal scroll behavior.
- evidence: read
- severity: medium
- fix: packages/hud/src/tool.ts, packages/hud/src/attach.ts
- size: design
- cause: wheel claimed by overflow alone without checking the input axis
- confidence: sure

## Files read

packages/hud/src/widgets/ButtonWidget.stories.tsx
packages/hud/src/widgets/button.ts
packages/hud/src/widgets/image.ts
packages/hud/src/widgets/label.ts
packages/hud/src/widgets/list/ListWidget.stories.tsx
packages/hud/src/widgets/list/cutDragSlot.ts
packages/hud/src/widgets/list/drawCuts.ts
packages/hud/src/widgets/list/drawList.ts
packages/hud/src/widgets/list/list.ts
packages/hud/src/widgets/list/listCuts.ts
packages/hud/src/widgets/list/listNav.ts
packages/hud/src/widgets/list/listReveal.ts
packages/hud/src/widgets/list/listView.ts

<!-- done: 12 findings, files read: 13 -->
