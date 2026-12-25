## Button measures collapsed whitespace but draws the original label
- where: packages/hud/src/widgets/button.ts:103 (hudButton.draw)
- scenario: A button labeled "Save   copy" is measured for "Save copy" by measureButton. Even at ample button width, ellipsize receives the uncollapsed string and only the collapsed text's part width, so the HUD can truncate a label the DOM shows in full.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/button.ts
- size: line
- cause: measurement and drawing normalize different strings
- confidence: sure

## List rows draw whitespace that their shared measure collapses
- where: packages/hud/src/widgets/list/drawList.ts:98 (hudItemList.draw)
- scenario: A layer label with repeated internal spaces can be ellipsized in a column wide enough for its DOM ItemList label because measureRowList measures collapsed text and the HUD draws the raw value.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/drawList.ts
- size: line
- cause: missing draw-time whitespace normalization
- confidence: sure

## Empty list messages can paint beyond a fixed-height list
- where: packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)
- scenario: With no rows, a fixed-height narrow list and a wrapping empty message, the empty branch emits every text line without the clipping group used for overflowing rows. The message can paint over widgets below, and scrolling never offsets it.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts
- size: function
- cause: empty branch bypasses scroll and clipping
- confidence: sure

## Button labels ignore the measured theme weight
- where: packages/hud/src/widgets/button.ts:99 (hudButton.draw)
- scenario: With a theme setting the button font weight to 700 and a font with regular and bold faces, the shared measure reserves bold text width. The HUD renders and fits the regular face. This changes the weight and can offset the label within the centered part.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/button.ts
- size: function
- cause: measured font weight dropped by rendering and fitting
- confidence: sure

## A long cut label can paint outside its list
- where: packages/hud/src/widgets/list/drawCuts.ts:68 (drawCutParts)
- scenario: Give a short, narrow list a custom cut label longer than its width. placeCutBar preserves the label's natural width even after the lines shrink to zero. The entire label is emitted outside the bar, and drawList only clips for vertical overflow or scroll.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawCuts.ts, packages/hud/src/widgets/list/drawList.ts, packages/ui-logic/src/rowListParts.ts
- size: function
- cause: cut parts have no horizontal overflow handling
- confidence: sure

## Deleting an earlier cut can move focus to a different cut
- where: packages/hud/src/widgets/list/listCuts.ts:185 (createListCuts.set)
- scenario: With cuts [b,d,f], Tab to d and have the owner remove b through setCuts([d,f]). The old focused slot 1 is still present, so the next Delete removes f. Focus should stay on d as its slot shifts to 0.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listCuts.ts
- size: function
- cause: focused slot is reused across owner array edits
- confidence: sure

## Confirming a keyboard cut move can leave the focused bar offscreen
- where: packages/hud/src/widgets/list/list.ts:175 (createList.setCuts)
- scenario: In a fixed-height list, focus a cut and press End. A controlled owner applies onCutsChange later, as the React story does through an effect. The key handler reveals the old bar, then setCuts moves it below the visible area without revealing it at the new position.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: reveal runs before the controlled layout update
- confidence: sure

## Resizing a list can hide its active row
- where: packages/hud/src/widgets/list/list.ts:176 (createList.setBounds)
- scenario: Focus the bottom row in a natural-height list, then shorten the same widget through setBounds to fit two rows. Its scroll remains zero and Enter still activates the clipped bottom row.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: line
- cause: resize clamps scroll without revealing the keyboard target
- confidence: sure

## A layout change above an active row can scroll it out of sight
- where: packages/hud/src/widgets/list/list.ts:151 (setRowsInner)
- scenario: In a fixed-height list with groupLabel deriving a heading from its rows, rename a row so the heading above the active row wraps. The active index remains the same, so the HUD skips reveal even if the keyboard row has moved below the viewport.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: reveal is keyed to the active index rather than the target rectangle
- confidence: sure

## Wheel scrolling leaves the previous cut highlighted
- where: packages/hud/src/widgets/list/list.ts:197 (createList.onPointer)
- scenario: Hover a cut and scroll until an ordinary row is under the stationary pointer. The wheel branch updates nav.hover only, leaving the cut marked hovered until another pointer event. Scrolling back can show the cut still lit even while a different row is highlighted.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: wheel hover refresh bypasses cut hit testing
- confidence: sure

## Keyboard focus is invisible on an empty selectable list
- where: packages/hud/src/widgets/list/list.ts:170 (createList)
- scenario: Tab to the Empty story's selectable list. It remains a focusable widget, disables the HUD focus ring, and draws only an empty message with no focus indication.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts
- size: function
- cause: custom focus rendering requires a row or cut
- confidence: sure

## Repeated navigation of an oversized row alternates the scroll position
- where: packages/hud/src/widgets/list/listView.ts:45 (scrollToShow)
- scenario: With a viewport shorter than one row, focus the first row and repeatedly press Home. Reveal first aligns the row's bottom, then its top, then its bottom again, even though the active row never changes.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/listView.ts
- size: function
- cause: reveal alternately attempts to satisfy incompatible edge constraints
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

<!-- done: 12 findings, files read: 11 -->
