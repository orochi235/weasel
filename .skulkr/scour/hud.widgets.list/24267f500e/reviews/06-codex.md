## The empty message scrolls logically while its paint stays fixed and unclipped
- where: packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)
- scenario: A fixed-height list with no rows and a wrapped empty message taller than the viewport claims the wheel and changes scrollTop. The message keeps painting at its original position, including outside the widget. It should scroll and clip to the viewport.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty-state return bypasses viewport handling
- confidence: sure

## Adding a group head can hide the focused row
- where: packages/hud/src/widgets/list/list.ts:151 (setRowsInner)
- scenario: Focus a row in a short list with groupLabel, then change the group's text so its header wraps onto extra lines while the row retains its index. A row refresh recomputes the geometry but skips revealing the focused row. Enter still acts on that row even if the new header has pushed it entirely below the viewport.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reveal keyed to index changes instead of geometry changes
- confidence: sure

## Button paint drops the font weight used to measure the label
- where: packages/hud/src/widgets/button.ts:99 (hudButton.draw)
- scenario: Set a theme's button weight to 700 and render a HUD button next to the DOM button as in the story. The HUD measures a bold label but paints with the renderer's default weight. Its ellipsis and RTL width calculation also use the default weight. The same resolved face should drive measurement, fitting and paint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured font weight discarded
- confidence: sure

## HUD button labels preserve whitespace that shared measurement collapses
- where: packages/hud/src/widgets/button.ts:103 (hudButton.draw)
- scenario: Enter "Save   as" into the button story and choose a width just sufficient for "Save as". The DOM label collapses the spaces and fits. The HUD fits the raw label and can add an unnecessary ellipsis.
- evidence: read
- severity: low
- fix:
- size: line
- cause: paint and measure use different label strings
- confidence: sure

## A long cut caption can paint over adjacent widgets
- where: packages/hud/src/widgets/list/drawCuts.ts:68 (drawCutParts)
- scenario: Give a 120 px auto-height list a long cut caption. The shared layout gives the caption its natural width even when the lines have shrunk to zero. The HUD paints the whole caption beyond the list, with no viewport clip when its height fits. The cut should constrain its paint to the list.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts
- size: function
- cause: unbounded caption paired with a vertical-only clip decision
- confidence: sure

## HUD row labels can ellipsize whitespace the shared measure collapses
- where: packages/hud/src/widgets/list/drawList.ts:100 (hudItemList.draw)
- scenario: Use an imported layer name such as "Background   copy" with a list width that fits the collapsed name. The shared measure and DOM list treat the spaces as one. HUD paint fits the raw string and can truncate a label that fits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw label passed to ellipsize
- confidence: sure

## HUD list text drops the measured font attributes
- where: packages/hud/src/widgets/list/drawList.ts:68 (hudItemList.draw)
- scenario: Draw an empty HUD list next to an empty DOM ItemList, or set the theme's normal font weight and draw rows and heads. The empty state uses upright paint although it wraps against the italic face, and the rows and heads use renderer-default weight instead of the measured theme weight. Paint and width fitting should use the measured faces.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/drawCuts.ts
- size: function
- cause: drawing and fitting preserve only family and size
- confidence: sure

## Wheel scrolling leaves the cut hover on the wrong bar
- where: packages/hud/src/widgets/list/list.ts:197 (createList)
- scenario: Hover a cut and wheel until a row is under the stationary pointer. The row gains hover but the old cut stays highlighted until pointer movement. Scrolling from a row onto a cut also fails to highlight it immediately.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wheel hover refresh bypasses cut routing
- confidence: sure

## Pointer focus can scroll the clicked row away before the press reaches it
- where: packages/hud/src/widgets/list/list.ts:216 (createList)
- scenario: In an unfocused one-row-high list with a selected row far below the top, click the first visible row. The HUD's pointer-down focus listener runs before press routing, and focus reveals the selected home row. The press then resolves against the scrolled view and can activate the selected row instead of the row the user clicked.
- evidence: read
- severity: medium
- fix: packages/hud/src/domFocus.ts
- size: function
- cause: unconditional keyboard reveal on pointer focus
- confidence: likely

## Blurring a cut drag can leave auto-height at the preview size
- where: packages/hud/src/widgets/list/list.ts:213 (createList)
- scenario: Drag a cut in an auto-height list whose groupLabel wraps differently after the membership changes, then move focus away during the drag. Drag moves fit the height to the preview. Blur discards the preview but skips refitting the view, leaving stale hit bounds or clipping the restored content until another layout update.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cut blur skips the refit used by other cancellations
- confidence: sure

## External cut edits can transfer keyboard focus to a different cut
- where: packages/hud/src/widgets/list/listCuts.ts:186 (createListCuts)
- scenario: Focus the second of three cuts, then have the owner remove the first cut through setCuts, for example from a companion DOM list. The second cut still exists in slot zero but the HUD leaves focus on slot one, now the third cut. The next Delete removes the wrong cut.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus identity stored exclusively as an array slot
- confidence: sure

## Empty lists keep a keyboard stop with no row or cut to operate
- where: packages/hud/src/widgets/list/list.ts:169 (createList)
- scenario: Tab through the Empty story. The canvas gives its empty HUD list a widget stop even though it has no row to activate, focus ring to draw, or cut to edit. The paired DOM list renders the empty state as a group with no item stop. Removing the last row from an interactive HUD list has the same result.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focusability depends on mode alone
- confidence: sure

## Typeahead carries an unfinished query across separate focus visits
- where: packages/hud/src/widgets/list/listNav.ts:103 (createListNav)
- scenario: Type "b" to reach Background, briefly move focus to a neighboring control and return before the typeahead timeout, then type "s" to reach Sketch. The HUD searches for "bs" as a continuation of the earlier visit. A fresh focus visit should search starting with "s".
- evidence: read
- severity: low
- fix:
- size: line
- cause: blur does not reset the typeahead buffer
- confidence: sure

## Repeated reveal calls oscillate on a row taller than the viewport
- where: packages/hud/src/widgets/list/listView.ts:45 (scrollToShow)
- scenario: A 20 px high list focuses a 32 px row. Reveal first aligns the row's bottom, then another reveal aligns its top, and subsequent reveals alternate. Holding End on the final row can repeatedly jump the viewport even though the active row has stopped moving.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal assumes the target fits in the viewport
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
