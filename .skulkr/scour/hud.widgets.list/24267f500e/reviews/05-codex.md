## Moving a cut above the active row can hide the keyboard target
- where: packages/hud/src/widgets/list/list.ts:175 (createList)
- scenario: In a fixed-height list showing exactly one row, focus the first row and then have the owner add a cut above it with minGroup 0. setCuts refits and clamps scroll but leaves scrollTop at zero, so the active row may be partially or fully clipped even though Enter still activates it. Reveal the focused target after this layout change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: refit does not reveal the keyboard target
- confidence: sure

## Scrolling under the pointer leaves the previous cut highlighted
- where: packages/hud/src/widgets/list/list.ts:196 (createList)
- scenario: Hover an editable cut in a scrollable list and wheel until a row or another cut is under the stationary pointer. The wheel path recomputes row hover alone, so the previous cut retains its hover color until a pointer move.
- evidence: read
- severity: low
- fix:
- size: function
- cause: wheel bypasses cut hover routing
- confidence: sure

## Blurring a cut drag can leave the list at its preview height
- where: packages/hud/src/widgets/list/list.ts:212 (createList)
- scenario: Give an auto-height list a groupLabel that summarizes each group's rows. Drag a cut so a summary wraps onto an extra line, then move focus programmatically before releasing. cuts.blur drops the preview, but the list keeps the taller preview bounds because reveal only clamps scroll and the unchanged draw theme skips refit. The blank area still claims pointer input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: blur restores the cut model without refitting the view
- confidence: sure

## A selected list with group headings uses the wrong accessibility structure
- where: packages/hud/src/widgets/list/list.ts:68 (listTree)
- scenario: Supply selectionMode and groupLabel without cuts. The HUD reports a listbox with options, while ItemList's shared mode contract calls for a grid with rows and cells when the list is split by group heads.
- evidence: read
- severity: low
- fix:
- size: line
- cause: split detection only checks cut bars
- confidence: sure

## Owner updates can transfer keyboard focus to a different cut
- where: packages/hud/src/widgets/list/listCuts.ts:185 (createListCuts)
- scenario: With cuts before rows b and d, Tab to the cut before b and have the owner reorder the cuts array from [b, d] to [d, b] without changing the drawn splits. The retained slot now names d, and Delete removes d. Focus should follow b across the owner reorder.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebase validates a slot without preserving cut identity
- confidence: sure

## Moving a cut with the keyboard during a drag can lose an edit
- where: packages/hud/src/widgets/list/listCuts.ts:224 (createListCuts)
- scenario: Start dragging the cut before c and press Down before releasing the pointer. The focused cut takes the key and requests a move while its drag is still open. If the owner applies that move, live() abandons the drag because c vanished. If the owner defers it, release can report a second edit based on the old cuts. Resolve the active drag before another input edits its cut.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard edits bypass the active drag lifecycle
- confidence: sure

## An empty message can paint outside a fixed-height list
- where: packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)
- scenario: Place a narrow, one-row-high list with a multiword empty message above another HUD control, then remove its final row. The message wraps and the early return draws every line without the overflow clip, so later lines can overlap the control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty drawing returns before overflow clipping
- confidence: sure

## Empty list text draws in a different font from its measurement
- where: packages/hud/src/widgets/list/drawList.ts:68 (hudItemList.draw)
- scenario: Show an empty message using a font with a registered italic face. The layout wraps using the italic emptyFont, but the renderer uses the regular row face to draw and ellipsize each line. This gives the wrong appearance and can truncate a line that already fit in the measured face.
- evidence: read
- severity: low
- fix:
- size: function
- cause: empty state reuses the row text renderer
- confidence: sure

## Standalone HUD list rendering drops swatches
- where: packages/hud/src/widgets/list/drawList.ts:94 (hudItemList.draw)
- scenario: Use the exported hudItemList with a row { id: 'ink', label: 'Ink', swatch: '#333' }. It typechecks, but the layout reserves no leading box and draw skips the swatch. The same row passed to hud.list shows its swatch because createList adds leadingWidth privately.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: swatch layout normalization exists only in the widget wrapper
- confidence: sure

## Long cut labels can paint across neighboring widgets
- where: packages/hud/src/widgets/list/drawCuts.ts:68 (drawCutParts)
- scenario: Set a descriptive cutLabel on a narrow auto-height list. Shared layout keeps the cut label's natural width, then drawCutParts paints the whole label. The list only clips on vertical overflow, so text can extend into an adjacent HUD widget.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts
- size: function
- cause: cut labels can overrun their bar without horizontal clipping
- confidence: sure

## HUD button drawing drops the measured label weight
- where: packages/hud/src/widgets/button.ts:99 (hudButton.draw)
- scenario: Compare the story's HUD and DOM buttons under a theme that sets --wzl-button-font-weight to 700. The HUD measures a bold label but draws it with the default weight and ellipsizes using that other face. The DOM draws the configured weight.
- evidence: read
- severity: low
- fix: packages/hud/src/menu/textWidth.ts
- size: function
- cause: draw and ellipsis discard the measured font weight
- confidence: sure

## Row labels preserve spaces that list measurement collapses
- where: packages/hud/src/widgets/list/drawList.ts:100 (hudItemList.draw)
- scenario: Display a row named 'Background  copy' near its natural measured width. Layout and the DOM collapse the double space, while HUD draw hands both spaces to the text engine. This can ellipsize a label that fits under the shared measure.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drawing bypasses label whitespace normalization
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
