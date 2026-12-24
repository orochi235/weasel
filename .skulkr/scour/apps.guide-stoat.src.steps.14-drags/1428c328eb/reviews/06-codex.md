## Open accepts scene documents whose node data the editor cannot render
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Save a document from another scene-document consumer with a node whose data is null, then open it in Stoat. The generic decoder checks the scene envelope and casts the payload to StoatData. Stoat installs it and the shape predicates read data.role from null. Open should reject incompatible data before replacing the current scene.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: unchecked application data at the file boundary
- confidence: likely

## Widening the sidebar pushes its right edge out of the guide frame
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:57 (.stoat-side)
- scenario: In the chapter's 832px embed, widen Panels toward the offered 480px limit. The 560px canvas and the non-shrinking sidebar alone then need 1040px. The body's auto margin has no remaining space to absorb and the root has no scroll container, so the sidebar overflows the frame instead of keeping its right edge anchored and its controls within reach.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.css, apps/guide-stoat/src/steps/14-drags/Stoat.tsx
- size: design
- cause: fixed canvas plus viewport-independent sidebar width
- confidence: sure

## A box hidden during a custom drag still moves on release
- where: apps/guide-stoat/src/steps/14-drags/move.ts:29 (moveBoxesAction.start)
- scenario: Hold a Boxes' own move drag on Start and use the Paint order visibility control with the keyboard to hide Start before releasing. The scene drops Start from the live selection, but the captured id still passes canMove because hiding changes neither its incarnation nor its lock. Releasing moves the hidden box and adds a Move history entry, so showing it again reveals an unintended edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/move.ts
- size: line
- cause: captured drag targets are rechecked for locks only
- confidence: likely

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

<!-- done: 3 findings, files read: 17 -->
