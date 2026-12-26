## New can be overwritten by an Open whose picker has not delivered its file
- where: apps/guide-stoat/src/steps/32-editor/file.ts:40 (openFromFile)
- scenario: Choose a file in Open. If the browser returns focus before delivering the file input's change event, as documented in storage's pickFile implementation, invoke New during that gap. New retires existing read tickets, but the pending Open takes its ticket after New and replaces the new document when the read finishes. New should retire that earlier Open even while it is awaiting the picker.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: invalidation starts after file selection
- confidence: sure

## File results disappear into the toolbar overflow on narrow layouts
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:129 (FileBar)
- scenario: Narrow the workspace until the File bar keeps its command group on the line and folds its trailing cells into More. Open an invalid JSON file using the visible Open command. The only error message is an output inside the closed overflow popover, so the command appears to do nothing until the user opens More. The result should be visible when Open completes regardless of which toolbar controls fit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/Stoat.tsx
- size: function
- cause: command feedback is a foldable toolbar cell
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
