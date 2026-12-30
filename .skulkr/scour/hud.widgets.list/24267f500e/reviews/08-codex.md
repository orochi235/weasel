## A cut can snap back on release after previewing a move
- where: packages/hud/src/widgets/list/cutDragSlot.ts:57 (createCutDragSlot.end)
- scenario: Drag a cut down one row, then back up to a point between that row's midpoint in the preview and its midpoint in the original layout. The preview still shows the cut below that row. Release there and the cut stays above it. Ending the drag marks it over before the shared drag recomputes the drop, so the HUD measures the original layout for the commit even though it measured the preview for the same release point.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listCuts.ts
- size: function
- cause: preview discarded during commit measurement
- confidence: sure

## Clicking a cut retains a focus ring from earlier row navigation
- where: packages/hud/src/widgets/list/list.ts:121 (routePointer)
- scenario: Tab into an editable list, use ArrowDown on a row, then click a cut. The HUD switches off keyboard focus visibility on the pointer press. The cut consumes the down event before the row navigation can reset its keyboard flag, so the clicked cut still draws the keyboard focus ring.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: cut presses bypass the pointer modality reset
- confidence: sure

## Home and End can leave the keyboard's row offscreen
- where: packages/hud/src/widgets/list/listReveal.ts:59 (createListReveal.relayout)
- scenario: Focus the first row of a height-limited list, wheel down until the first row is clipped away, then press Home. The list handles the key but keeps the same scroll because the keyboard target and its layout rectangle are unchanged. Home should bring the first row into view even when it was already the active row. End has the same problem at the other end.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: explicit keyboard navigation relies on layout-change detection
- confidence: sure

## Busy cuts expose the same accessibility state as idle cuts
- where: packages/hud/src/widgets/list/listCuts.ts:287 (createListCuts.node)
- scenario: A consumer returns true from cutBusy while an edit is pending. The HUD draws a spinner, but the separator's accessible node has the same state and name as when the cut was idle. The corresponding DOM CutBar announces this state with aria-busy.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: design
- cause: spinner state omitted from accessibility tree
- confidence: sure

## HUD lists use automatic bidi direction inside explicitly RTL lists
- where: packages/hud/src/widgets/list/drawList.ts:119 (hudItemList.draw)
- scenario: Draw the label "Layer 1!" in an RTL HUD. The row box and text placement move to the right, but the text command still uses automatic direction, which takes the first strong Latin letter as the paragraph direction and leaves the terminal punctuation on the right. The DOM ItemList inherits RTL, which puts that punctuation at the left of the embedded LTR text. Empty messages, group heads, and cut labels have the same omission.
- evidence: read
- severity: low
- fix: packages/hud/src/widgets/list/drawCuts.ts, packages/hud/src/measureEnv.ts
- size: design
- cause: layout direction applied to boxes only
- confidence: sure

## HUD buttons do not show the Space key's held state
- where: packages/hud/src/widgets/button.ts:181 (createButton.onKey)
- scenario: Focus a HUD button and hold Space. Space arms activation on release, but the button keeps its resting or hover fill throughout the hold because the draw state only reads the pointer press. The native Button next to it in ButtonWidget shows its active state while Space is held.
- evidence: read
- severity: low
- fix:
- size: function
- cause: keyboard press state omitted from draw state
- confidence: sure

## HUD buttons use automatic bidi direction inside explicitly RTL HUDs
- where: packages/hud/src/widgets/button.ts:123 (hudButton.draw)
- scenario: Draw a button labeled "Save!" in an RTL HUD. The label's position is right-aligned, but the text command takes its direction from the first strong character and displays the exclamation mark on the right. The same label in the DOM Button inherits the RTL paragraph direction and displays the exclamation mark to the left of the Latin word.
- evidence: read
- severity: low
- fix: packages/hud/src/measureEnv.ts
- size: function
- cause: layout direction applied to boxes only
- confidence: sure

## A group head that grows during a cut drag can make the preview oscillate
- where: packages/hud/src/widgets/list/listCuts.ts:189 (createListCuts)
- scenario: In a narrow list with a cut above the third row, use groupLabel to show a short first-group heading for two rows and a multiline summary for three rows. Drag down just past the third row's midpoint. The preview moves the cut below that row and grows the first heading, pushing the row's midpoint back below the stationary pointer. The next drag sync picks the old gap, shortening the heading and making the same point pick the new gap again. A stationary pointer should resolve to a stable gap.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/cutDragSlot.ts
- size: design
- cause: drag thresholds depend on the preview they produce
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
