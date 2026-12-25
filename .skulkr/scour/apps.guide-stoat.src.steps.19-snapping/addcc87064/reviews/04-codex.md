## The Start color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:223 (StoatEditor)
- scenario: Recolor the initial scene so Start receives Done's gradient, or Paint Start with a custom color. The slider displays and announces the blue swatch although Start still has the other fill. Deleting Start also leaves the control active even though changing it can do nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unknown and missing fills are mapped to the first palette entry
- confidence: sure

## Add box can report that there is space when every slot is occupied
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)
- scenario: Open a Stoat document whose four row IDs exist but one has been repurposed for a group. The action counts fewer than four boxes and enables itself, but addBox checks ID occupancy and silently does nothing. Both paths should use the same slot test.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: function
- cause: different predicates for availability and allocation
- confidence: sure

## A hidden box can still attract a connection snap
- where: apps/guide-stoat/src/steps/19-snapping/centers.ts:17 (BOX_CENTERS.collect)
- scenario: Hide Work or its parent with the Paint order panel, then drag a connection from Start near Work's former center. Render-order enumeration still includes Work, and drawnBox measures geometry independent of visibility. The connector can snap to that invisible center even though picking at release cannot resolve Work.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: center collection omits effective visibility
- confidence: sure

## The color slider attempts to update a locked box
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:71 (setBoxColor)
- scenario: Lock Start or its layer in Paint order and move Start's color slider. The control still calls scene.update, whose lock guard throws. The slider should prevent that edit while the target is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
- size: function
- cause: slider and handler omit the effective lock check
- confidence: sure

## Add box remains enabled when the boxes layer is locked
- where: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx:166 (StoatEditor)
- scenario: Lock the boxes layer with a slot still free, then invoke Add box. The command is enabled, but scene.add refuses insertion into the locked layer and throws. The command should be disabled with the corresponding reason.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: line
- cause: action eligibility omits destination layer lock
- confidence: sure

## Open installs documents without validating Stoat node data
- where: apps/guide-stoat/src/steps/19-snapping/file.ts:29 (openFromFile)
- scenario: Save a Stoat file, change Start's JSON data to null, and reopen it. The generic decoder validates the scene structure and accepts opaque app data, then loadState installs it. Stoat's list and painters subsequently read data.role and throw instead of Open rejecting the file before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic type arguments stand in for runtime validation
- confidence: sure

## Recolor attempts to rewrite locked boxes
- where: apps/guide-stoat/src/steps/19-snapping/edits.ts:49 (recolor)
- scenario: Lock Start in Paint order and choose Edit → Recolor. The operation still includes Start and tries to replace its blue fill with Done's gradient. Its adapter routes setData to scene.update, which refuses the locked write. The command should account for locked boxes before building the batch.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/commands.ts
- size: function
- cause: batch targets are chosen without checking locks
- confidence: sure

## Resizing a box leaves its label at the old center
- where: apps/guide-stoat/src/steps/19-snapping/drawBox.ts:74 (LABEL_PAINTER)
- scenario: Widen Start by dragging only its right edge. The box's center moves, but the child label keeps its original dimensions and the painter centers text in that child's pose. The label no longer appears centered in the box it names.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/19-snapping/Stoat.tsx, apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx, apps/guide-stoat/src/steps/19-snapping/edits.ts
- size: design
- cause: the label rectangle is captured at insertion and does not follow the box size
- confidence: sure

## Clicking an unavailable box row clears the existing selection
- where: apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx:40 (SelectionList)
- scenario: Hide Work in Paint order, select Start, then activate Work's Boxes row with a plain click or Enter. The row passes Work to the replace-selection policy, and the scene removes the hidden ID from that replacement. The result is an empty selection. The row should communicate that Work is unavailable and preserve the existing selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rows expose selection actions for unreachable nodes
- confidence: sure

## Modified clicks on the connection handle claim the press without consuming the click
- where: apps/guide-stoat/src/steps/19-snapping/connect.ts:112 (connectContribution)
- scenario: Hold Ctrl or Shift and click a connection handle without moving. The exclusive handle claims the pointer press and accepts the modifier for a drag, but the unmodified-only click binding cannot match. The claimed click is dropped and can produce the development warning the grab action is meant to avoid.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag and click bindings accept different modifiers on an exclusive handle
- confidence: sure

## Files read

apps/guide-stoat/src/steps/19-snapping/ActionButton.tsx
apps/guide-stoat/src/steps/19-snapping/BoxInsert.tsx
apps/guide-stoat/src/steps/19-snapping/DispatchLog.tsx
apps/guide-stoat/src/steps/19-snapping/HistoryPanel.tsx
apps/guide-stoat/src/steps/19-snapping/PageCaption.tsx
apps/guide-stoat/src/steps/19-snapping/SelectionList.tsx
apps/guide-stoat/src/steps/19-snapping/Stoat.css
apps/guide-stoat/src/steps/19-snapping/Stoat.tsx
apps/guide-stoat/src/steps/19-snapping/TreePanel.tsx
apps/guide-stoat/src/steps/19-snapping/arrange.ts
apps/guide-stoat/src/steps/19-snapping/centers.ts
apps/guide-stoat/src/steps/19-snapping/commands.ts
apps/guide-stoat/src/steps/19-snapping/connect.ts
apps/guide-stoat/src/steps/19-snapping/drawBox.ts
apps/guide-stoat/src/steps/19-snapping/edits.ts
apps/guide-stoat/src/steps/19-snapping/file.ts
apps/guide-stoat/src/steps/19-snapping/handle.ts
apps/guide-stoat/src/steps/19-snapping/menus.ts
apps/guide-stoat/src/steps/19-snapping/paint.ts
apps/guide-stoat/src/steps/19-snapping/preset.ts
apps/guide-stoat/src/steps/19-snapping/rulers.ts
apps/guide-stoat/src/steps/19-snapping/tools.ts

<!-- done: 10 findings, files read: 22 -->
