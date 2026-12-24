## Opening an incompatible scene can replace Stoat's document with one its commands cannot edit
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Open a valid scene-document envelope saved from a scene with just a default layer, as permitted by the scene serialization API. Generic decoding validates the envelope and scene structure, and loadState replaces Stoat's layers and clears its old history. Stoat reports the file opened, but Add box sees an empty row and enables, then tries to insert onto the missing boxes layer and throws. The editor should reject incompatible documents before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/edits.ts
- size: function
- cause: generic snapshot validation leaves app-specific layer and data invariants unchecked
- confidence: sure

## Recolor stays enabled when there are too few boxes to rotate their fills
- where: apps/guide-stoat/src/steps/14-drags/edits.ts:51 (canRecolor)
- scenario: Delete all but one box and open Edit. Recolor is enabled, but invoking it gives the remaining box its existing fill. With no boxes the command is also enabled and produces no changes. Both cases should refuse the action with a reason.
- evidence: read
- severity: low
- fix:
- size: line
- cause: availability checks locks but omits minimum operand count
- confidence: sure

## Files read
apps/guide-stoat/src/steps/14-drags/ActionButton.tsx
apps/guide-stoat/src/steps/14-drags/DispatchLog.tsx
apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx
apps/guide-stoat/src/steps/14-drags/PageCaption.tsx
apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
apps/guide-stoat/src/steps/14-drags/StartColor.tsx
apps/guide-stoat/src/steps/14-drags/Stoat.css
apps/guide-stoat/src/steps/14-drags/Stoat.tsx
apps/guide-stoat/src/steps/14-drags/TreePanel.tsx
apps/guide-stoat/src/steps/14-drags/bindings.ts
apps/guide-stoat/src/steps/14-drags/commands.ts
apps/guide-stoat/src/steps/14-drags/drawBox.ts
apps/guide-stoat/src/steps/14-drags/edits.ts
apps/guide-stoat/src/steps/14-drags/file.ts
apps/guide-stoat/src/steps/14-drags/menus.ts
apps/guide-stoat/src/steps/14-drags/move.ts
apps/guide-stoat/src/steps/14-drags/paint.ts
<!-- done: 2 findings, files read: 17 -->
