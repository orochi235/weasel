## The dispatch log can collapse to zero height
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:95 (.stoat-dispatches)
- scenario: In a short window or a narrow frame where the toolbar wraps, leave less than 320 CSS pixels below the toolbar and drag Start. The fixed-height stage consumes all the available space and the log shrinks to zero height. Scrolling the outer step can reveal the overflowing stage but cannot reveal the log's records because the log's own scroll viewport has collapsed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: Dispatch log has no minimum viewport height
- confidence: sure

## Open can replace the document with data that crashes the editor
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Save Stoat, then open a copy of the saved JSON with Start's fill removed while its role remains "box". The decoder checks the generic snapshot shape without checking node data. The load clears the existing document and history, then StartColor dereferences data.fill.paint on the next render. Open should refuse the incompatible document before replacing the active one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Application data is trusted after generic envelope validation
- confidence: sure

## An older Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Open a large saved document, then open a smaller local document while the first file's text is still being read. If the smaller read finishes first, the first request can subsequently replace both the newer document and its status. The latest Open should determine the result.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/14-drags/commands.ts
- size: design
- cause: Asynchronous loads have no request ownership
- confidence: sure

## An in-progress custom move can overwrite a newer pose edit
- where: apps/guide-stoat/src/steps/14-drags/move.ts:33 (movedPose)
- scenario: In Boxes' own move mode, drag Start and invoke Nudge right 10 while the drag is held, for example with a second pointer on the toolbar. The nudge keeps the same node incarnation, so release passes canMove and writes the press-time pose plus pointer travel, erasing the nudge from the resulting position. The drag should preserve the intervening edit or stop when its starting pose is superseded.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Commit checks node identity but uses a stale base pose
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
