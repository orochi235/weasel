## Own move sends children of a turned group in the wrong direction
- where: apps/guide-stoat/src/steps/15-keys/move.ts:26 (movedPose)
- scenario: Turn the opening group, select Work in the Boxes list, switch to Boxes' own move, and drag Work horizontally. The preview and committed move follow the turned parent's axes because the world delta is added to a parent-local pose. Both should follow the pointer in world space.
- evidence: read
- severity: medium
- size: function
- cause: world delta applied in parent coordinates
- confidence: sure

## Adding after a deletion can stack two boxes in the same slot
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, then delete Box 1 and add another box. The surviving count is one, so the new Box 2 lands on the existing Box 2 at x = 180 while the first slot remains empty. Adding should use the free slot.
- evidence: read
- severity: medium
- size: design
- cause: live count used as slot identity
- confidence: sure

## Start's color slider remains interactive after Start is deleted
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)
- scenario: Delete Start, then operate its color slider. The slider presents the first palette color and accepts input, but setBoxColor returns without changing anything. The control should indicate that its target is unavailable.
- evidence: read
- severity: low
- size: line
- cause: missing target and off-palette fill share the same fallback
- confidence: sure

## Start's color slider reports blue for fills outside its palette
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:215 (StoatEditor)
- scenario: Paint Start with a custom color from the color field, or use Recolor to give it the opening gradient. The slider announces the first palette color, #9ecae1, even though Start has a different fill. It should indicate that no palette step represents the current fill.
- evidence: read
- severity: low
- size: design
- cause: off-palette sentinel clamped to a real color
- confidence: sure

## Deeper nested groups lose their indentation in the Boxes list
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:85 (Boxes list depth rules)
- scenario: Add several boxes and repeatedly group the previous group with another box until an inner box reaches depth four. SelectionList emits data-depth="4", but the stylesheet only covers depths one through three. The inner box is shown with default padding instead of nesting one step farther in.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
- size: function
- cause: hard-coded indentation depths
- confidence: sure

## Open can report failure after replacing the current document
- where: apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)
- scenario: Open a saved scene whose document snapshot and pairing fingerprint are intact but whose history names an op that cannot be restored. Strict history restore throws after loadState has already installed the new document. The status says it could not open the file even though the previous document has been replaced.
- evidence: read
- severity: medium
- size: function
- cause: document replacement precedes fallible history restore
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:99 (label)
- scenario: With the default kit mover, select Start and drag its right edge wider. The body resizes, but the label is a separate mark with a 120 by 80 pose and the kit resize keeps frame contents where they draw. The text stays at its original center instead of centering in the new body. Added boxes use the same fixed-size label representation.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/drawBox.ts, apps/guide-stoat/src/steps/15-keys/edits.ts
- size: design
- cause: label layout independent of the resized box
- confidence: sure

## One visibility solo takes several undo operations to reverse
- where: apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:42 (write)
- scenario: With the opening scene visible, Alt-click Start's visibility toggle in Paint order. LayerList returns one change set that hides the backdrop and other boxes or groups. Each scene setter writes its own history entry, so Undo restores only one flag and leaves the rest of the solo applied. One Undo should reverse the single visibility command.
- evidence: read
- severity: medium
- size: function
- cause: one toggle change set applied as independent edits
- confidence: sure

## Open accepts scene data the Stoat UI cannot read
- where: apps/guide-stoat/src/steps/15-keys/file.ts:23 (openFromFile)
- scenario: Open a generic scene document with a mark on the boxes layer whose data is null. The generic shape decoder accepts that data and loading installs it. On render, listedOf reads n.data.role and throws. Open should reject documents that lack the Stoat data its controls and painters require.
- evidence: read
- severity: medium
- size: design
- cause: generic type argument used in place of application data validation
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
