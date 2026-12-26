## New cannot invalidate an Open still waiting for the file picker
- where: apps/guide-stoat/src/steps/32-editor/file.ts:40 (openFromFile)
- scenario: Start Open and let the native picker hand back its result slowly. After focus returns, run New before the input delivers its change event. New calls dropOpens, but the pending Open takes a fresh token when the file finally arrives and replaces the new document. A delayed cancel can likewise replace the New status with “Nothing opened.” New should invalidate both kinds of late picker result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Open first captures its generation after the picker resolves
- confidence: sure

## The only file status is hidden when the File bar overflows
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:129 (FileBar)
- scenario: Narrow the frame until the trailing File status folds into More, then use File → Open to pick an invalid JSON file. The failure text is drawn in the inert measurement lane while More is closed, so the editor gives no visible or accessible result until the user opens More. The status should remain available while toolbar controls overflow.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: operation feedback is a foldable toolbar cell
- confidence: sure

## Files read

apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts

<!-- done: 2 findings, files read: 8 -->
