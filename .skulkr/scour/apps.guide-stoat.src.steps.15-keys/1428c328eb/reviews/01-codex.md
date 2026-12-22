## Nested selection rows lose indentation after three ancestors
- where: apps/guide-stoat/src/steps/15-keys/Stoat.css:85 (selection list depth rules)
- scenario: Repeatedly group an existing group with another box until an inner box has four ancestors. SelectionList emits data-depth="4", but the row falls back to root-level padding instead of appearing deeper than its parent.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/15-keys/SelectionList.tsx
- size: design
- cause: finite depth selectors for a recursive hierarchy
- confidence: sure

## Add box reuses an occupied slot after deleting an earlier box
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:30 (addBox)
- scenario: Add two boxes, delete Box 1, then add another box. The remaining count is one, so the new box is also named Box 2 and lands exactly over the surviving Box 2 while the first slot stays empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/Stoat.tsx
- size: function
- cause: box count used as a free slot index
- confidence: sure

## Duplicating opening boxes consumes Add box capacity
- where: apps/guide-stoat/src/steps/15-keys/edits.ts:25 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. The duplicates have fresh ids and retain the box role, so Add box reports "The row is full" with every add slot still empty.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: added box identity inferred from exclusion of opening ids
- confidence: sure

## Start's color slider still accepts input when Start is locked or deleted
- where: apps/guide-stoat/src/steps/15-keys/Stoat.tsx:213 (StoatEditor)
- scenario: Lock Start in Paint order and press an arrow key on its color slider. The slider invokes setBoxColor, which calls scene.update and hits the scene's lock refusal. Deleting Start instead leaves a live slider whose input silently does nothing. The control should be unavailable when its target cannot be edited.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/15-keys/edits.ts
- size: function
- cause: slider does not gate input on target editability
- confidence: sure

## Group commands remain enabled for a locked group
- where: apps/guide-stoat/src/steps/15-keys/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order, then click Turn group or Move group. The command is enabled because the group exists, but setPose throws on the lock and the action registry rejects the trigger. The menu should show that the command is unavailable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: enablement checks existence only
- confidence: sure

## One Paint order solo action requires multiple undos
- where: apps/guide-stoat/src/steps/15-keys/TreePanel.tsx:42 (TreePanel)
- scenario: With both layers visible, Alt-click the boxes visibility checkbox to solo it, then Alt-click the backdrop visibility checkbox to switch the solo. The change map contains both a show and a hide. Each gets its own history entry, so one Undo can leave an intermediate visibility state instead of restoring the previous solo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multi-row callback writes outside a batch
- confidence: sure

## Opening a document can replace the scene and then report that Open failed
- where: apps/guide-stoat/src/steps/15-keys/file.ts:24 (openFromFile)
- scenario: Open a saved scene whose history still has the matching scene fingerprint but contains an operation unsupported by the current reader. loadState replaces the current document first, then strict restorePairedHistory throws and the catch reports "Could not open" even though the document changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene load and history restore share a failure message after mutation
- confidence: sure

## Open accepts incompatible node payloads into Stoat's scene
- where: apps/guide-stoat/src/steps/15-keys/file.ts:23 (openFromFile)
- scenario: Pick a structurally valid scene document containing a boxes-layer mark whose data is null, such as a saved document with the mark payload removed by a JSON editor. The generic decoder does not validate application data, so the scene is loaded and SelectionList reads data.role during the resulting render and throws. Open should reject incompatible data before replacing the current scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: generic decoder type arguments substituted for runtime payload validation
- confidence: sure

## Dispatch records from the two canvases appear in the same unlabeled log
- where: apps/guide-stoat/src/steps/15-keys/DispatchLog.tsx:86 (DispatchLog)
- scenario: Press B in the main canvas, activate Overview with a Shift-click on empty space, then press B there. The root dep switches to the Overview trace, but its records prepend to the main canvas's records and show no source, so readers cannot tell which dispatcher ranked which candidates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: active trace changes while records keep no canvas identity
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
