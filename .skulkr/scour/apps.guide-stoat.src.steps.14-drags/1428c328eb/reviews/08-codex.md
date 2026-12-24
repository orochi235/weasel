## The dispatch log can disappear below the canvas in a short frame
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:93 (.stoat-dispatches)
- scenario: Embed the step in a short frame where the toolbar leaves 320 pixels for the body, then drag a box. The nonshrinking stage and the gap consume the available height and the dispatch log shrinks to zero, so the recorded drag cannot be inspected even by scrolling the log.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero minimum log height beneath a nonshrinking stage
- confidence: sure

## The sidebar seam keeps increasing the layout width after it runs out of room
- where: apps/guide-stoat/src/steps/14-drags/Stoat.tsx:65 (SIDE)
- scenario: In the chapter's 832-pixel embed, widen the sidebar to 480 pixels. The fixed 560-pixel canvas and nonshrinking sidebar alone require 1040 pixels, before padding or the seam. The panel's right edge and controls run outside the embed instead of the seam stopping at the available width.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.css
- size: function
- cause: sidebar width limit independent of available space
- confidence: sure

## Opening a JSON document can replace the scene with data its painters cannot read
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Save a Stoat file, remove Start's fill field in a JSON editor, and open it. The generic decoder validates the envelope and structural node fields without checking Stoat data. The scene replacement succeeds and StartColor then dereferences the missing fill in colorIndexOf. Open should report the invalid file while retaining the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: application data asserted by a generic type argument
- confidence: sure

## A slower earlier Open can overwrite a later successful Open
- where: apps/guide-stoat/src/steps/14-drags/commands.ts:54 (commandsOf)
- scenario: Choose a large saved document, then invoke Open again while the first File.text() is outstanding and choose a small saved document. The small document can load first, then the earlier read replaces its scene and history and reports the earlier file's name. The later Open should determine the active document.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/file.ts
- size: function
- cause: concurrent opens commit in file-read completion order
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

<!-- done: 4 findings, files read: 17 -->
