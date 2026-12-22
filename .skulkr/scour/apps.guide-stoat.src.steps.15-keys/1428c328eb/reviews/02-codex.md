## Add box overlaps a surviving box after a deletion
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving count is one, so the new box takes Box 2's coordinates and label while Box 2 is still there. The free first slot is skipped.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: box count used as free slot index
- confidence: sure

## The overview lacks the move and resize bindings promised for it
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:287 (StoatEditor)
- scenario: Leave Drag with at its default, then drag a box in the overview. The overview installs FEATURES, which omits move and resize, while the main canvas installs KIT_FEATURES. Chapter 15 describes the overview as having the same presets and bindings except for the Arrange keymap.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: line
- cause: overview uses the base preset list
- confidence: sure

## The default sidebar extends past the guide's configured frame
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:53 (.stoat-body)
- scenario: Open Chapter 15 in its configured 832-pixel frame. The fixed 560-pixel stage and 260-pixel sidebar take 820 pixels before the resize seam and outer padding. The right side runs past the frame, and dragging the seam up to the offered 480 pixels pushes more of the sidebar out of view. The two panes should fit or have an intentional overflow path.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: design
- cause: pane widths and resize limits ignore available body width
- confidence: sure

## Start's color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)
- scenario: Delete Start and operate Start's color. The enabled slider advertises blue and still accepts input, but setBoxColor has no target and ignores each change. The control should signal that Start is unavailable.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: line
- cause: missing target treated as palette index zero
- confidence: sure

## Start's color slider announces blue for a gradient
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)
- scenario: Choose Edit → Recolor in the opening scene. Done's gradient rotates to Start. colorIndexOf returns -1, but the slider displays and announces the first palette color. The control should represent the out-of-palette fill explicitly.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: out-of-palette sentinel clamped to a real color
- confidence: sure

## An invalid history can replace the document during a failed Open
- where: apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)
- scenario: Open a Stoat save whose scene is intact but whose paired history contains an unrecognized op, for example a save from a build with a different op registry. loadState replaces the live scene and clears its history. Strict restore then throws and Open reports failure after the previous document and undo stack have already been displaced.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/file.ts
- size: function
- cause: live state replaced before history validation
- confidence: sure

## A single solo visibility gesture needs multiple Undo commands
- where: apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:43 (TreePanel.write)
- scenario: With several box rows visible, Alt-click a visibility checkbox in Paint order. LayerList sends the sibling visibility changes together, then write applies each through its own scene mutator outside a batch. Undo restores one changed row at a time and exposes intermediate visibility states that the user never chose.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/TreePanel.tsx
- size: function
- cause: multi-row edit applied without a batch
- confidence: sure

## Duplicating opening boxes consumes Add box slots
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:24 (addedBoxesOf)
- scenario: Duplicate Start before using Add box. The duplicate has a new id, so addedBoxesOf counts it even though Duplicate placed it near Start and left the added-box row empty. The first Add box starts at slot two, and four duplicates make the action say the empty row is full.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: design
- cause: ids outside the opening set treated as row occupancy
- confidence: sure

## Move group and Turn group remain available for a locked group
- where: apps/guide-stoat/src/steps/15-keys/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and open Arrange. Both commands still advertise that they can run because the group exists, although their pose writes are subject to the scene's lock guard. They should refuse at the action's enabled check and expose the lock reason.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/commands.ts
- size: line
- cause: action checks existence without checking reachability
- confidence: sure

## Files read

apps/guide-stoat/src/steps/15-keys/ActionButton.tsx
apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx
apps/guide-stoat/src/steps/15-keys/HistoryPanel.tsx
apps/guide-stoat/src/steps/15-keys/PageCaption.tsx
apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
apps/guide-stoat/src/steps/15-keys/Stoat.css
apps/guide-stoat/src/steps/15-keys/Stoat.tsx
apps/guide-stoat/src/steps/15-keys/TreePanel.tsx
apps/guide-stoat/src/steps/15-keys/arrange.ts
apps/guide-stoat/src/steps/15-keys/bindings.ts
apps/guide-stoat/src/steps/15-keys/commands.ts
apps/guide-stoat/src/steps/15-keys/drawBox.ts
apps/guide-stoat/src/steps/15-keys/edits.ts
apps/guide-stoat/src/steps/15-keys/file.ts
apps/guide-stoat/src/steps/15-keys/menus.ts
apps/guide-stoat/src/steps/15-keys/move.ts
apps/guide-stoat/src/steps/15-keys/paint.ts

<!-- done: 9 findings, files read: 17 -->
