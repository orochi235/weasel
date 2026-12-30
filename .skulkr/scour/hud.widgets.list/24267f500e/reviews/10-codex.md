## A cut can commit to a different gap from its release preview
- where: packages/hud/src/widgets/list/listCuts.ts:190 (createListCuts)
- scenario: With a cut above C, drag just above B's midpoint, then back to just below B's original midpoint. The preview keeps the cut above B because that bar has moved B's midpoint down. On release at the same point, the drag marks itself over before calculating the commit, so the span callback switches back to the owner's layout and the drop leaves the cut above C. The preview should show the gap that the release commits.
- evidence: read
- severity: medium
- fix: packages/ui-logic/src/cutDrag.ts
- size: function
- cause: drag spans measured from preview layout
- confidence: sure

## HUD rows reserve space for decorations and controls they cannot draw
- where: packages/hud/src/widgets/list/drawList.ts:52 (hudListFace)
- scenario: Supply a row face with a trailing control width to share geometry with a DOM list. The HUD truncates the label to make room for the control, but offers no way to provide or draw it. An explicit leading width behaves the same way without a swatch, and is silently replaced when a swatch is supplied.
- evidence: read
- severity: low
- fix:
- size: design
- cause: inherited layout-only fields on widget rows
- confidence: sure

## Group headers and cuts can share accessibility keys with ordinary rows
- where: packages/hud/src/widgets/list/list.ts:75 (listTree)
- scenario: Use a namespaced row ID such as 'head:0' and provide a group label. The row and first group header get the same sibling key despite the public tree contract requiring unique sibling keys. A subscriber reconciling the tree by key cannot distinguish the row from the header.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: caller IDs overlap synthetic keys
- confidence: sure

## Clicking a cut can leave the keyboard focus ring visible
- where: packages/hud/src/widgets/list/list.ts:119 (routePointer)
- scenario: Move between rows with an arrow key, then click an editable cut. The HUD switches to pointer focus visibility, but the cut handles the down event before list navigation can clear its keyboard flag. The cut draws a focus ring even though the same click on a row clears it.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: cut pointer handling bypasses modality reset
- confidence: sure

## Leaving the last cut by Tab scrolls back to an unrelated row
- where: packages/hud/src/widgets/list/listCuts.ts:139 (cutKeyStep)
- scenario: In a short scrolling list with the active row near the top and an editable cut near the bottom, Tab from the row to the cut, then Tab to the next HUD widget. Before handing Tab to the HUD, the cut clears its focus. The relayout reveals the old active row and jumps back up even though focus is leaving the list.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: focus cleared before outer Tab handoff
- confidence: sure

## Cut accessibility keys change when an earlier cut is deleted
- where: packages/hud/src/widgets/list/listCuts.ts:288 (node)
- scenario: With two cuts, remove the first through setCuts while the second remains. The remaining cut keeps its held identity for keyboard focus, but its public tree key changes from cut:1 to cut:0, reusing the removed cut's key. Consumers using the documented stable node keys see the removed node persist and the surviving node disappear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: accessibility keys use mutable slots
- confidence: sure

## Swatches can paint outside the list's horizontal bounds
- where: packages/hud/src/widgets/list/drawList.ts:155 (hudItemList.draw)
- scenario: Put a swatch on a row in a narrow list, such as a panel resized to 16 pixels with ordinary theme padding. The fixed 12-pixel swatch starts after the padding and extends past the right edge. The row rectangle fits, so the overflow check omits the clip and the swatch paints into its neighbor.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow detection omits row decorations
- confidence: sure

## Icons and spinners can paint outside a small HUD button
- where: packages/hud/src/widgets/button.ts:115 (hudButton.draw)
- scenario: Draw a button with both leading and trailing icons into a narrow toolbar slot. Measurement shrinks the label to zero while keeping both icons and the gaps at their original sizes. Drawing emits the icons without any button-bounds clip, so they can overlap the adjacent toolbar controls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflowing fixed parts drawn without a clip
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

<!-- done: 8 findings, files read: 13 -->
