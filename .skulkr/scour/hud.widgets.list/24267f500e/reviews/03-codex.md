## The empty message paints outside a short list and ignores its scroll position
- where: packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)
- scenario: Give a fixed-height list a long empty message at a narrow width. The message wraps and paints below the widget. Wheeling changes scrollTop but the message stays in place. It should scroll and clip to the same viewport as rows.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty-state return bypasses scroll and clipping
- confidence: sure

## The empty message drops its italic styling
- where: packages/hud/src/widgets/list/drawList.ts:78 (hudItemList.draw)
- scenario: Use a registered font with an italic variant and render an empty message beside ItemList. The shared layout specifies an italic empty face but the HUD paints the regular row face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shared row text helper ignores empty font
- confidence: sure

## A focused row can scroll out of view when cuts change above it
- where: packages/hud/src/widgets/list/list.ts:151 (setRowsInner), packages/hud/src/widgets/list/list.ts:175 (setCuts)
- scenario: Focus a row near the bottom of a short viewport, then insert a cut above it through setCuts. The row moves down without changing index and can disappear while still receiving Enter. A group heading gaining wrapped lines above the active row during setRows has the same effect.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reveal depends on row index rather than changed geometry
- confidence: sure

## Wheel scrolling leaves the previous cut bar highlighted
- where: packages/hud/src/widgets/list/list.ts:197 (createList.onPointer)
- scenario: Hover a bar in a short list and wheel until the stationary pointer sits on a row or a different bar. The old bar retains its hover color and the new bar does not light up until the pointer moves.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wheel refreshes row hover only
- confidence: sure

## Clicking a cut can move it without any pointer movement
- where: packages/hud/src/widgets/list/listCuts.ts:202 (createListCuts.pointer)
- scenario: Press a cut, then let the owner insert rows above it before release. Release at the original point without moving. The release samples that point against the new row midpoints and commits a move although the user only clicked to focus.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release computes a drop without an established drag
- confidence: sure

## Long cut labels paint into neighboring HUD content
- where: packages/hud/src/widgets/list/drawCuts.ts:68 (drawCutParts), packages/hud/src/widgets/list/drawList.ts:114 (hudItemList.draw)
- scenario: Give an auto-height list a narrow fixed width and a cut label longer than that width. The cut layout preserves the label's natural width after line lengths reach zero, the HUD paints the whole label, and the list emits no clip because its height fits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewport clipping tests vertical overflow only
- confidence: sure

## Rendered button and row labels use different whitespace from measurement
- where: packages/hud/src/widgets/button.ts:103 (hudButton.draw), packages/hud/src/widgets/list/drawList.ts:101 (hudItemList.draw)
- scenario: Use a label pasted with several spaces between two words. Shared measurement collapses the spaces, but drawing ellipsizes the original string. A button with ample outer width can truncate its final word because its label part is only as wide as the collapsed text. A list row near the width limit also truncates a label that fits in ItemList.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: draw skips shared whitespace normalization
- confidence: sure

## Replacing the cut array can transfer keyboard focus to a different cut
- where: packages/hud/src/widgets/list/listCuts.ts:186 (createListCuts.rebase)
- scenario: With cuts before c and e, Tab to the cut before c. Let the owner remove that cut through setCuts(['e']). The surviving cut takes slot zero and the next Delete removes e even though it never received focus through a user action.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: focus stored in a mutable array slot
- confidence: sure

## A list split only by group headings still announces itself as a listbox
- where: packages/hud/src/widgets/list/list.ts:68 (listTree)
- scenario: Set selectionMode and groupLabel with no cuts. The HUD announces a listbox and omits the drawn heading. ItemList treats group headings as a split and uses grid semantics, and the HUD tree is documented in drawn order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessibility tree recognizes only cut bars as group boundaries
- confidence: sure

## Shrinking the viewport can hide the keyboard's active row
- where: packages/hud/src/widgets/list/list.ts:176 (createList.setBounds)
- scenario: Focus the last row in a list tall enough to show all its rows, then shrink the height with setBounds. Scroll stays at zero, leaving the active row clipped even though Enter still activates it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: resize clamps scroll without revealing focus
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

<!-- done: 10 findings, files read: 11 -->
