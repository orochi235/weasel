## The button story's constrained-width label can draw off center
- where: packages/hud/src/widgets/button.ts:122 (hudButton.draw)
- scenario: Set the story to a narrow width and enter a long label whose last fitting prefix plus ellipsis is narrower than the measured label box. The HUD centers the box but aligns that shorter text to the box's start. The label's visible center shifts away from the center of a label-only button.
- evidence: read
- severity: low
- fix:
- size: line
- cause: text positioned from the pre-truncation box
- confidence: sure

## The Multiple story only ever selects one row
- where: packages/hud/src/widgets/list/ListWidget.stories.tsx:25 (ListWidget)
- scenario: Choose Multiple and activate Ink then Notes. Both widgets advertise multiple selection, but Notes replaces Ink because both callbacks write one current ID and every row's selected flag is derived from equality to that ID. The story cannot demonstrate keeping both rows selected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: single-selection state in all modes
- confidence: sure

## A cut can drop back to its original gap on release despite showing the next gap
- where: packages/hud/src/widgets/list/listCuts.ts:189 (createListCuts)
- scenario: With rows A/B/C and a cut above B, drag it below B, then move back to a Y between B's midpoint with the cut below it and B's midpoint with the cut above it. The preview stays below B because spans come from the preview layout. Release at that same point. CutDrag.end sets over before resampling, so the HUD supplies the owner layout and the drop leaves the cut above B. The visible preview and committed gap should agree.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/cutDragSlot.ts
- size: function
- cause: drag placement reads different row geometry before and during commit
- confidence: sure

## Home can leave the keyboard row scrolled out of view
- where: packages/hud/src/widgets/list/list.ts:218 (createList.onKey)
- scenario: Focus a short list of eight rows with its first row active, then wheel down until that row is clipped. Press Home. The key is consumed but the view stays where it was because the keyboard target and its rectangle are unchanged. A navigation key targeting the first row should bring it back into view.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listNav.ts, packages/hud/src/widgets/list/listReveal.ts
- size: function
- cause: explicit keyboard navigation uses layout-change-only reveal
- confidence: sure

## Clicking a cut after keyboard navigation keeps its keyboard-only ring
- where: packages/hud/src/widgets/list/list.ts:121 (routePointer)
- scenario: Use ArrowDown on a focused list, then click a cut bar in that same list. The HUD clears its focus-visible flag, but the cut consumes down before ListNav clears its keyed flag. The clicked cut gets a focus ring while a row clicked in the same situation would suppress it.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: cut presses skip input-modality reset
- confidence: sure

## HUD button labels ignore the DOM button's cap-height centering
- where: packages/hud/src/widgets/button.ts:122 (hudButton.draw)
- scenario: Compare the story's HUD and DOM buttons with an all-capitals label in the shared font. The DOM label trims to the cap-height and alphabetic-baseline edges before centering. The HUD draws the full font line centered in the button, so the capital glyphs sit at a different vertical position.
- evidence: read
- severity: low
- fix: packages/hud/src/measureEnv.ts
- size: function
- cause: draw uses full-line centering and the measure environment supplies no cap height
- confidence: sure

## A hovered HUD row uses the page color in place of the hover wash
- where: packages/hud/src/widgets/list/drawList.ts:138 (hudItemList.draw)
- scenario: Hover an unselected HUD row over a canvas already filled with the theme surface. The row is filled with that same surface and can show no hover change. The corresponding DOM row uses `--wzl-surface-hover`, which remains visible over the surface.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wrong theme token for hover
- confidence: sure

## A swatch can paint past a narrow list's right edge
- where: packages/hud/src/widgets/list/drawList.ts:157 (hudItemList.draw)
- scenario: Draw a one-row list with a swatch in a narrow sidebar cell, leaving less than 12 px after the row's left padding. Its row rectangle fits the list, so the overflow test supplies no clip even though the fixed-size swatch extends past the right edge. The swatch should stay within the visible list area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow detection omits the swatch rectangle
- confidence: sure

## Mixed-direction labels use a different bidi base direction from the list
- where: packages/hud/src/widgets/list/drawList.ts:120 (hudItemList.draw)
- scenario: In an RTL HUD, draw a row labeled `ABC שלום!`. The widget right-aligns the label box but falls back to the text renderer's automatic paragraph direction, which sees the leading Latin letters and lays out an LTR paragraph. A DOM ItemList inheriting RTL resolves mixed runs and punctuation with an RTL base direction.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/drawCuts.ts, packages/hud/src/widgets/button.ts, packages/hud/src/measureEnv.ts
- size: design
- cause: inline direction is used for positioning but omitted from text layout
- confidence: sure

## A focused cut can retain hover styling after the keyboard moves it away
- where: packages/hud/src/widgets/list/listCuts.ts:269 (createListCuts.key)
- scenario: Hover a cut, focus it, and move it with End while keeping the pointer still. Apply the callback's new cuts with setCuts. The hover key follows the cut to the bottom, so the displaced bar stays highlighted until the pointer moves. The hover belongs to the bar under the pointer, if any.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: hover tracks cut identity through geometry changes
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

<!-- done: 10 findings, files read: 13 -->
