## Add box reuses an occupied slot after an earlier box is deleted

- where: apps/guide-stoat/src/steps/09-actions/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The new box gets Box 2's position and label, covering the surviving Box 2 while the first slot stays empty.
- evidence: read
- severity: medium
- size: function
- cause: box count used as free slot index
- confidence: sure

## Duplicating an opening box consumes Add box capacity

- where: apps/guide-stoat/src/steps/09-actions/edits.ts:25 (addedBoxesOf)
- scenario: Duplicate Start from the toolbar, then click Add box. The first added box lands in slot 2 and is named Box 2 because Start's copy has a fresh ID. Four opening-box copies can disable Add box while the added row is empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/Stoat.tsx
- size: design
- cause: opening ID exclusion substitutes for slot ownership
- confidence: sure

## Add box remains enabled on a locked destination layer

- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:115 (StoatEditor)
- scenario: Lock the Boxes layer in Paint order while the added row has space. Add box remains enabled in the toolbar and Edit menu, but scene.add throws on that layer and the registry rejects the click. The action should refuse up front with the lock reason.
- evidence: read
- severity: medium
- size: line
- cause: enablement checks capacity alone
- confidence: sure

## The color slider attempts writes to a locked Start box

- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:159 (StoatEditor)
- scenario: Lock Start or the Boxes layer in Paint order and press an arrow on Start's color slider. The slider remains interactive and calls scene.update, which throws on the locked target. Deleting Start similarly leaves a slider with no editable target, though that path silently returns.
- evidence: read
- severity: medium
- size: function
- cause: slider availability ignores target existence and lock state
- confidence: sure

## Move group and Turn group stay enabled when the opening group is locked

- where: apps/guide-stoat/src/steps/09-actions/commands.ts:32 (commandsOf)
- scenario: Lock the opening group in Paint order, then choose Move group or Turn group. Both commands appear available, but scene.setPose throws and the registry rejects the action. Both commands should report the lock before invocation.
- evidence: read
- severity: medium
- size: line
- cause: group enablement checks existence alone
- confidence: sure

## Recolor offers an edit that a locked box makes fail

- where: apps/guide-stoat/src/steps/09-actions/commands.ts:56 (commandsOf)
- scenario: Lock Work and choose Recolor. The enabled menu item attempts to rotate every box's fill, including Work's. The scene rejects the locked update and rolls the whole batch back. The menu should refuse with a reason when its rotation cannot run.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/09-actions/edits.ts
- size: function
- cause: action has no enablement guard over its write set
- confidence: sure

## The color slider announces blue when Start has a gradient

- where: apps/guide-stoat/src/steps/09-actions/Stoat.tsx:162 (StoatEditor)
- scenario: Choose Recolor once in the initial scene. Start receives Done's gradient, but the color slider reports the blue swatch as its current value. The control needs to distinguish a fill outside its swatches from blue.
- evidence: read
- severity: low
- size: function
- cause: missing swatch index clamped to blue
- confidence: sure

## One Paint order solo gesture produces multiple undo steps

- where: apps/guide-stoat/src/steps/09-actions/TreePanel.tsx:42 (TreePanel)
- scenario: Alt-click Work's visibility checkbox in the initial tree. LayerList sends several flag changes for the one gesture, and the panel records them separately. One Undo restores only the last flag and leaves the rest of the solo gesture applied.
- evidence: read
- severity: medium
- size: function
- cause: multi-row changes applied outside a scene batch
- confidence: sure

## Files read

apps/guide-stoat/src/steps/09-actions/ActionButton.tsx
apps/guide-stoat/src/steps/09-actions/HistoryPanel.tsx
apps/guide-stoat/src/steps/09-actions/PageCaption.tsx
apps/guide-stoat/src/steps/09-actions/SelectionList.tsx
apps/guide-stoat/src/steps/09-actions/Stoat.css
apps/guide-stoat/src/steps/09-actions/Stoat.tsx
apps/guide-stoat/src/steps/09-actions/TreePanel.tsx
apps/guide-stoat/src/steps/09-actions/commands.ts
apps/guide-stoat/src/steps/09-actions/drawBox.ts
apps/guide-stoat/src/steps/09-actions/edits.ts
apps/guide-stoat/src/steps/09-actions/menus.ts
<!-- done: 8 findings, files read: 11 -->
