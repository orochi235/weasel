## Releasing a moved cut can commit a different gap from the preview
- where: packages/hud/src/widgets/list/cutDragSlot.ts:59 (createCutDragSlot)
- scenario: With rows A, B, C and a cut above B, drag down until the bar moves below B. Then move back to a point between B's midpoint in the preview and its original midpoint, and release there. The bar still previews below B because B has shifted up. The commit sees the original layout because the shared drag sets over before reading spans, so it picks the original gap and reports no change. Release at the unchanged point should keep the preview.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/listCuts.ts, packages/ui-logic/src/cutDrag.ts
- size: function
- cause: commit reads row geometry after switching off the preview
- confidence: sure

## The multiple-selection story always replaces its one selected row
- where: packages/hud/src/widgets/list/ListWidget.stories.tsx:25 (ListWidget)
- scenario: Switch the story's selectionMode control to multiple and activate Ink and then Highlights. Each side still marks at most one row selected because both callbacks replace the same scalar id. The story should let users select more than one row in this mode.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: scalar selection state shared by all modes
- confidence: sure

## Tabbing out from an end cut scrolls the list back to its old row
- where: packages/hud/src/widgets/list/listCuts.ts:139 (cutKeyStep)
- scenario: In a short list with the active row near the top and an editable cut at the bottom, Tab from the row to the cut, then Tab to the next HUD widget. The boundary step clears the cut before HUD focus actually moves, so listReveal sees a switch back to the old row and scrolls to it. Leaving the list should keep its scroll on the last stop visited.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: an unhandled boundary Tab changes the internal focus target
- confidence: sure

## A surviving cut changes its accessible identity when an earlier cut is removed
- where: packages/hud/src/widgets/list/listCuts.ts:290 (createListCuts.node)
- scenario: Create cuts above B and D, focus D's bar, and call setCuts(['d']). The focus hold correctly keeps D active, but D's separator key changes from cut:1 to cut:0 and the wrapping node changes keys too. The accessibility tree promises stable keys for surviving nodes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: accessibility keys use array slots instead of persistent cut keys
- confidence: sure

## A row can duplicate the accessibility key of a group head or cut
- where: packages/hud/src/widgets/list/list.ts:76 (listTree)
- scenario: Name a row head:0 and supply groupLabel, for example when the HUD list shows a document's named sections. The first group head and that row both use head:0 as sibling keys, violating the accessible tree's uniqueness contract. Row keys need a namespace of their own.
- evidence: read
- severity: low
- fix:
- size: line
- cause: row IDs and synthetic sibling keys use the same namespace
- confidence: sure

## The cut spinner's waiting state is absent from the accessible tree
- where: packages/hud/src/widgets/list/listCuts.ts:287 (createListCuts.node)
- scenario: Set cutBusy to return true for a cut while a save is pending. HUD drawing shows its spinner, but the separator's accessible node carries no waiting state. The matching ItemList separator reports aria-busy for this option.
- evidence: read
- severity: low
- fix: packages/hud/src/widget.ts, packages/hud/src/accessibleMirror.ts
- size: design
- cause: the mirror's node model has no busy state
- confidence: sure

## Mixed-direction labels are reordered using the first strong character instead of the HUD direction
- where: packages/hud/src/widgets/button.ts:122 (hudButton.draw)
- scenario: In an RTL HUD, draw a button or list row labeled “ABC - אבג”. The layout positions the text in its RTL slot but the text command uses direction auto, so the Latin first strong character makes the paragraph LTR. The run order should follow the RTL paragraph direction, as it does in the corresponding DOM control. The cut and head paths likewise omit direction.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/drawList.ts, packages/hud/src/widgets/list/drawCuts.ts
- size: function
- cause: direction is applied to placement only
- confidence: sure

## The cut color hook can send currentColor to a renderer that rejects it
- where: packages/hud/src/widgets/list/drawCuts.ts:46 (drawCutParts)
- scenario: Set the ItemList hook --wzl-cut-color to currentColor in a theme shared with the HUD. Cut drawing passes that value into solid paints for the line and label. The GL renderer's parseColor rejects currentColor. The HUD should resolve the hook to a concrete color as it already does for the default cut colors.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: hook color bypasses currentColor resolution
- confidence: sure

## A narrow list can draw a row swatch outside its bounds
- where: packages/hud/src/widgets/list/drawList.ts:69 (drawnRects)
- scenario: Size a HUD list with a swatch to a 16 px-wide strip. Row layout keeps the 12 px swatch after the leading padding, so the painted swatch extends past the right edge with ordinary theme padding. The overflow test checks the row's full-width rect but omits the swatch and its stroke, so the list does not apply its promised clip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow detection omits row decoration geometry
- confidence: sure

## Hiding and showing a widget mid-press leaves its pointer press armed
- where: packages/hud/src/widgets/button.ts:194 (createButton.setHidden)
- scenario: Press a HUD button or a list row, hide and show the widget through its setter while the pointer remains held, then release over the original target. The HUD routes up because the widget is visible again, and the original down still activates it. A cut drag in the same list is canceled on hide, but the row and button press states survive.
- evidence: read
- severity: medium
- fix: packages/hud/src/widgets/list/list.ts, packages/hud/src/widgets/list/listNav.ts
- size: function
- cause: hiding leaves the row and button press reducers armed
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
