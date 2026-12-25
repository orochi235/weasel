## Overview resizing bypasses the minimum box size
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:273 (StoatEditor)
- scenario: Resize a shared box below 60 by 40 from the interactive overview → the overview uses the default select tool while the main canvas applies the explicit minimum to the same scene.
- evidence: read
- severity: medium
- size: line
- cause: select-tool configuration omitted from overview
- confidence: sure

## Start's color slider reports blue for a gradient or an unrelated solid color
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:213 (StoatEditor)
- scenario: Use Recolor to cycle a gradient onto Start, or use the inspector to give it an off-palette fill → the slider announces the first palette color, blue, even though Start has a different fill.
- evidence: read
- severity: low
- size: function
- cause: off-palette value clamped to first swatch
- confidence: sure

## Start's color slider stays active after Start is deleted
- where: apps/guide-stoat/src/steps/26-text/Stoat.tsx:210 (StoatEditor)
- scenario: Delete Start and operate the slider → it presents a blue value and accepts interaction, but setBoxColor has no target and silently returns. The control should be unavailable while its target is absent.
- evidence: read
- severity: low
- size: line
- cause: no target-existence check for slider availability
- confidence: sure

## Add box remains enabled for a locked lane and throws when invoked
- where: apps/guide-stoat/src/steps/26-text/edits.ts:32 (canAddBox)
- scenario: Lock the lane using Paint order while it still has an open slot, then click Add box or press B → the capacity check allows the action, but scene.add refuses the locked parent. The action should report the lock before attempting the write.
- evidence: read
- severity: medium
- size: line
- cause: enabled check ignores inherited and direct locks
- confidence: sure

## Recolor attempts to update locked boxes
- where: apps/guide-stoat/src/steps/26-text/edits.ts:60 (recolor)
- scenario: Lock Work in Paint order, then choose Recolor → the batch still includes a setData op for Work, whose scene update refuses the lock. Recolor should refuse up front or rotate fills only among editable boxes.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/commands.ts
- size: function
- cause: recolor targets every box regardless of editability
- confidence: sure

## The 100% command jumps away from the current page
- where: apps/guide-stoat/src/steps/26-text/commands.ts:76 (commandsOf)
- scenario: Navigate to page 2 and choose 100% → HOME_VIEW sets scale to one and resets the origin to page 1. The zoom command should retain the current view's focal point.
- evidence: read
- severity: medium
- size: line
- cause: home view substituted for a zoom about the viewport center
- confidence: sure

## A connect drag can snap to a different box and miss the visible drop target
- where: apps/guide-stoat/src/steps/26-text/connect.ts:83 (connectAction)
- scenario: Place boxes close together and release over the edge of one while the pointer remains within snap reach of the center of another → the final hit test runs at the snapped point, so it can link to the other box. The displayed snapped endpoint and drop acceptance should resolve the same eligible target, including when a grid-independent alignment snap pulls the endpoint off a box.
- evidence: read
- severity: low
- size: function
- cause: generic point snapping precedes independent target hit test
- confidence: likely

## Locking Start leaves its color slider able to attempt a forbidden write
- where: apps/guide-stoat/src/steps/26-text/edits.ts:79 (setBoxColor)
- scenario: Lock Start using Paint order, then move its color slider → the handler opens a batch and scene.update throws for the locked node. The control should refuse the edit before the write.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx
- size: line
- cause: color write checks role but ignores locks
- confidence: sure

## Resizing a box leaves its label laid out in the old rectangle
- where: apps/guide-stoat/src/steps/26-text/document.ts:42 (label)
- scenario: Shrink Start from its bottom-right handle → the box changes dimensions while the label retains its 120 by 80 layout area, so its centering and wrap width no longer match the box. Tool-drawn and lane-added labels likewise capture the original dimensions.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/26-text/BoxInsert.tsx, apps/guide-stoat/src/steps/26-text/edits.ts, apps/guide-stoat/src/steps/26-text/label.ts
- size: design
- cause: label frame captured at creation without a resize dependency
- confidence: sure

## The history panel carries the previous document's last step into a newly opened file
- where: apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx:14 (HistoryPanel)
- scenario: Undo Recolor, then open a saved Stoat document with no edits → the history list switches to the opened file while the last-step output still says undo: Recolor. Opening replaces the document in the same Scene instance, so the panel's local last-step state is retained.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/26-text/Stoat.tsx, apps/guide-stoat/src/steps/26-text/file.ts
- size: function
- cause: last-step state keyed to scene instance rather than document replacement
- confidence: likely

## Files read

apps/guide-stoat/src/steps/26-text/ActionButton.tsx
apps/guide-stoat/src/steps/26-text/BoxInsert.tsx
apps/guide-stoat/src/steps/26-text/DispatchLog.tsx
apps/guide-stoat/src/steps/26-text/GridField.tsx
apps/guide-stoat/src/steps/26-text/HistoryPanel.tsx
apps/guide-stoat/src/steps/26-text/PageCaption.tsx
apps/guide-stoat/src/steps/26-text/Preferences.tsx
apps/guide-stoat/src/steps/26-text/SelectionList.tsx
apps/guide-stoat/src/steps/26-text/Stoat.css
apps/guide-stoat/src/steps/26-text/Stoat.tsx
apps/guide-stoat/src/steps/26-text/StylePanel.tsx
apps/guide-stoat/src/steps/26-text/TreePanel.tsx
apps/guide-stoat/src/steps/26-text/arrange.ts
apps/guide-stoat/src/steps/26-text/centers.ts
apps/guide-stoat/src/steps/26-text/commands.ts
apps/guide-stoat/src/steps/26-text/connect.ts
apps/guide-stoat/src/steps/26-text/document.ts
apps/guide-stoat/src/steps/26-text/drawBox.ts
apps/guide-stoat/src/steps/26-text/edits.ts
apps/guide-stoat/src/steps/26-text/file.ts
apps/guide-stoat/src/steps/26-text/fonts.ts
apps/guide-stoat/src/steps/26-text/handle.ts
apps/guide-stoat/src/steps/26-text/label.ts
apps/guide-stoat/src/steps/26-text/lane.ts
apps/guide-stoat/src/steps/26-text/link.ts
apps/guide-stoat/src/steps/26-text/menus.ts
apps/guide-stoat/src/steps/26-text/pages.ts
apps/guide-stoat/src/steps/26-text/paint.ts
apps/guide-stoat/src/steps/26-text/prefs.ts
apps/guide-stoat/src/steps/26-text/preset.ts
apps/guide-stoat/src/steps/26-text/properties.ts
apps/guide-stoat/src/steps/26-text/rulers.ts
apps/guide-stoat/src/steps/26-text/tools.ts

<!-- done: 10 findings, files read: 33 -->
