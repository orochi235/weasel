## Releasing a cut can undo the position shown by the drag preview
- where: packages/hud/src/widgets/list/cutDragSlot.ts:58 (createCutDragSlot.end)
- scenario: Move a cut from before B to after B, then ease the pointer back to between B's preview midpoint and its original midpoint. B moved up in the preview, so the pointer is still below its preview midpoint and the bar stays after B. Release there. The shared drag marks itself over before computing the commit, so the HUD supplies the owner's old row positions and the release leaves the cut before B. The committed gap should match the final preview.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/cutDrag.ts, packages/hud/src/widgets/list/listCuts.ts
- size: function
- cause: commit switches to unpreviewed geometry before resolving the final gap
- confidence: sure

## A narrow HUD list can draw a swatch outside its bounds
- where: packages/hud/src/widgets/list/drawList.ts:69 (drawnRects)
- scenario: Draw an unscrolled auto-height list in a narrow sidebar with a swatch row and a width smaller than the swatch plus the horizontal padding. The measured row rect still fits exactly, but its leading box extends outside the list. The overflow check misses that box so the swatch paints into adjacent space. The HUD list promises clipping on both axes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipping test omits the leading swatch
- confidence: sure

## Tabbing out from a cut scrolls the list back to its previous row
- where: packages/hud/src/widgets/list/listCuts.ts:139 (cutKeyStep)
- scenario: In a short scrolling list, leave the row stop on the first row and Tab to a cut near the end. Tab again from that last stop to the next HUD widget. The unhandled Tab clears the cut focus before HUD focus leaves. The list's reveal then scrolls to the first row, even though the row never receives focus.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts
- size: function
- cause: boundary Tab changes the internal focus target before blur
- confidence: sure

## Removing a drag's preview destination can drop focus from the surviving cut
- where: packages/hud/src/widgets/list/list.ts:159 (setRowsInner)
- scenario: With rows A through E and the owner's cut before B, drag its preview to before D. Call setRows without D while the drag is live. Rebase checks the stale preview against the new rows and drops cut focus because D is gone. The following drag sync can still place the original cut before B or another surviving row, but the bar has already lost keyboard focus.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listCuts.ts
- size: function
- cause: focus rebases before the preview is synchronized
- confidence: sure

## A keyboard scroll leaves the hover highlight on the old row
- where: packages/hud/src/widgets/list/listReveal.ts:59 (createListReveal.relayout)
- scenario: Hover a row near the top of a short, focused list and use the arrow keys until the list scrolls by one row. Keep the pointer still. The formerly hovered row can remain visible and highlighted a row away from the pointer, while the row now under the pointer has no hover highlight. The wheel path re-hit-tests hover after scrolling, but keyboard reveal never does.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listNav.ts, packages/hud/src/widgets/list/listCuts.ts
- size: function
- cause: hover is recomputed only for wheel-driven scroll
- confidence: sure

## Revealing a hidden button can revive a press started before it disappeared
- where: packages/hud/src/widgets/button.ts:194 (createButton.setHidden)
- scenario: Press and hold a button, hide it while its panel is temporarily closed, then show the same widget before releasing. It redraws as pressed and fires its old press on release because hiding never clears the armed pointer state. A press interrupted by hiding should end without activation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility changes leave the pointer press armed
- confidence: sure

## Revealing a hidden list can revive a pending row activation
- where: packages/hud/src/widgets/list/list.ts:185 (createList.setHidden)
- scenario: Press a row, hide the list, then show the same widget before releasing over that row. Hiding calls the cut synchronizer, so a cut drag is canceled, but the row still activates from the old press.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: hiding invalidates cut drags but keeps row presses
- confidence: sure

## An empty list drops its visible empty-state message from accessibility
- where: packages/hud/src/widgets/list/list.ts:103 (listTree)
- scenario: Focus a selectable HUD list named Layers with zero rows and empty set to "No layers match the filter". The HUD draws the message but the accessible tree exposes only an empty listbox named Layers. The corresponding DOM ItemList exposes the message in its empty group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the accessible tree only includes rows, bars, and group heads
- confidence: sure

## Cut nodes use slot numbers as identity even when the cut moves to another slot
- where: packages/hud/src/widgets/list/listCuts.ts:290 (createListCuts.node)
- scenario: Read the accessibility tree for a list with a cut before D, then insert a cut before B ahead of it in setCuts. The cut before D keeps its focus identity in createCutHolds, but its accessible key changes and the new cut before B takes its old key. Consumers of HudAccessibleTree are promised a stable key for the same node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessibility keys bypass the existing stable cut keys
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

<!-- done: 9 findings, files read: 13 -->
