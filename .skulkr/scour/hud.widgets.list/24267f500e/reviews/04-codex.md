## A focused row can scroll out of sight when its index stays the same
- where: packages/hud/src/widgets/list/list.ts:151 (setRowsInner)
- scenario: Focus the selected row in a short scrolling list with a cut named for the first row of its group above it. Replace that first row in place with a different id while keeping the selected row and its index. The cut disappears, shifting the focused row upward, but the reveal check skips it. With enough rows below to keep the previous scroll offset valid, Enter still activates a row that can be clipped.
- evidence: read
- severity: medium
- size: function
- cause: reveal gated on index changes instead of geometry
- confidence: sure

## Resizing a focused list can hide the keyboard target
- where: packages/hud/src/widgets/list/list.ts:176 (setBounds)
- scenario: Focus the selected last row with all rows visible, then shrink the viewport to a few rows. The scroll offset stays zero and the next Enter activates the now-invisible last row.
- evidence: read
- severity: medium
- size: line
- cause: resize only clamps scroll
- confidence: sure

## A deferred cut update leaves the focused separator offscreen
- where: packages/hud/src/widgets/list/list.ts:175 (setCuts)
- scenario: In the Cuts story's controlled update pattern, adapt the list to a short fixed viewport, focus a cut, then press End. The keyboard handler reveals the old separator before React applies the new cuts. Once setCuts moves the focused separator below the last row, it stays clipped while the next cut key still acts on it.
- evidence: read
- severity: medium
- size: line
- cause: controlled update skips focus reveal
- confidence: sure

## Scrolling under a stationary pointer leaves the wrong cut highlighted
- where: packages/hud/src/widgets/list/list.ts:197 (onPointer)
- scenario: Hover a cut in a scrolling list and wheel until a row occupies that point. The row hover updates, but the old cut remains highlighted anywhere it is still visible. Scrolling a cut beneath the pointer likewise fails to highlight it.
- evidence: read
- severity: low
- size: function
- cause: wheel refreshes row hover only
- confidence: sure

## Cut labels and spinners can paint outside a narrow list
- where: packages/hud/src/widgets/list/drawCuts.ts:71 (drawCutParts)
- scenario: Give a cut a long label and set cutBusy in a narrow auto-height sidebar. placeCutBar preserves the label's natural width and places the spinner beyond it. The HUD draws both outside its bounds, and drawList's vertical-only overflow test supplies no clip when the height fits.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts, packages/ui-logic/src/rowListParts.ts
- size: function
- cause: cut parts can exceed the available run without clipping
- confidence: sure

## A selectable list with group heads retains listbox semantics
- where: packages/hud/src/widgets/list/list.ts:68 (listTree)
- scenario: Supply selectionMode and groupLabel with no cuts. The group head is drawn, but the accessibility container is still a listbox even though the shared listMode contract includes group heads among the parts that require grid mode for a selectable list.
- evidence: read
- severity: low
- size: line
- cause: split detection checks only cuts
- confidence: sure

## A wrapped empty message ignores the fixed viewport and its scroll offset
- where: packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)
- scenario: Give a short fixed-height list no rows and a narrow width with a multi-line empty message. The view measures overflow and claims the wheel, and scrolling updates scrollTop, but the empty branch paints every line at the original position without a clip. The message spills beyond the viewport and the wheel does not move it.
- evidence: read
- severity: medium
- size: function
- cause: empty drawing returns before scroll and clipping
- confidence: sure

## HUD row drawing uses whitespace the shared measure collapses
- where: packages/hud/src/widgets/list/drawList.ts:100 (hudItemList.draw)
- scenario: A row label copied from a padded text column contains several spaces between words. The list measures the collapsed label like the DOM's single-line label, but the HUD passes the original spaces to ellipsize and to the text command. The HUD can truncate a label that fits at the same measured width.
- evidence: read
- severity: low
- size: line
- cause: normalization omitted in drawing
- confidence: sure

## Standalone HUD list drawing can omit a declared swatch
- where: packages/hud/src/widgets/list/drawList.ts:91 (hudItemList.draw)
- scenario: Pass a row with a swatch straight to hudItemList.measure and hudItemList.draw, using the public HudListState type. Without an explicit leadingWidth there is no leading box and the color is omitted. Passing the same row to createList draws the swatch because the factory adds the width.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: swatch width is supplied only by the widget wrapper
- confidence: sure

## Removing an earlier cut can move keyboard focus to a different separator
- where: packages/hud/src/widgets/list/listCuts.ts:185 (set)
- scenario: Tab to the middle of three cuts and have the owner remove the first cut with setCuts while keeping the other two. The focused cut still exists but takes the preceding slot. The old slot now belongs to the last cut, so the focus indicator moves there and Delete removes it.
- evidence: read
- severity: medium
- size: function
- cause: controlled cut updates retain slot without checking identity
- confidence: sure

## A cut dragged out of the visible viewport cannot reach gaps that require scrolling
- where: packages/hud/src/widgets/list/listCuts.ts:168 (follow)
- scenario: Drag a cut to the bottom edge of a short fixed-height list with more rows below. Holding the pointer there leaves scrolling still and the preview stays near the visible rows. Reaching a modestly lower offscreen gap requires leaving the widget and using unrelated canvas space as a drag surface, if enough space exists.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listView.ts
- size: design
- cause: cut drag does not scroll its viewport
- confidence: likely

## Focusing a list with a pointer can move the row being clicked
- where: packages/hud/src/widgets/list/list.ts:212 (onFocusChange)
- scenario: Start with an unfocused short list, the last row selected, and the first rows visible. Press one of those visible rows. The DOM pointerdown handler focuses the widget, and the focus callback reveals the remembered or selected row even for pointer focus. The rows shift under the pointer before release, so the same coordinates can land on a different row or invalidate the press. Clicking a visible row should activate that row.
- evidence: read
- severity: medium
- fix: packages/hud/src/hud.ts, packages/hud/src/domFocus.ts
- size: function
- cause: focus entry reveals the keyboard target on a pointer press
- confidence: likely

## The exported HUD button measures icons and loading but draws neither
- where: packages/hud/src/widgets/button.ts:101 (hudButton.draw)
- scenario: Use the exported headless button with an iconOnly state and a string icon, or set loading on a labeled button. The public state inherits these options from ButtonFace, and measurement reserves the icon or spinner, but drawing skips every part other than label. An icon-only button is an empty box and a loading button has a blank spinner slot.
- evidence: read
- severity: medium
- size: design
- cause: drawing supports fewer parts than the declared face
- confidence: sure

## Button drawing truncates a label whose collapsed text fits
- where: packages/hud/src/widgets/button.ts:103 (hudButton.draw)
- scenario: Pass a button label with padded spaces, such as "Save   changes". MeasureButton computes the label part from collapsed whitespace. The HUD ellipsizes the original string against that smaller box and can show an ellipsis even when the DOM button fits the full visible label.
- evidence: read
- severity: low
- size: line
- cause: draw and measure use different label strings
- confidence: sure

## Files read

packages/hud/src/widgets/ButtonWidget.stories.tsx
packages/hud/src/widgets/button.ts
packages/hud/src/widgets/image.ts
packages/hud/src/widgets/label.ts
packages/hud/src/widgets/list/ListWidget.stories.tsx
packages/hud/src/widgets/list/drawCuts.ts
packages/hud/src/widgets/list/drawList.ts
packages/hud/src/widgets/list/list.ts
packages/hud/src/widgets/list/listCuts.ts
packages/hud/src/widgets/list/listNav.ts
packages/hud/src/widgets/list/listView.ts

<!-- done: 14 findings, files read: 11 -->
