## The overview crops ordinary multi-page documents
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:194 (StoatEditor)
- scenario: Use Add page until the page run is wider than 2,400 world units, or open a document with such a run. The 240-pixel overview fits with the default minimum scale of 0.1, so it shows only part of the run. The overview is supposed to show every page after the run changes.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: overview fit uses the editor's default minimum zoom
- confidence: sure

## Shift does not constrain a connection drag
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:75 (connectAction)
- scenario: Drag a connection handle at an arbitrary angle in empty space and hold Shift. The connector keeps that arbitrary angle although the action advertises Shift as Constrain. The action passes the held modifier to the snap session but supplies no constraint, so inputFlat leaves the point free in both axes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing constraint in the snap request
- confidence: sure

## Opening a document keeps the previous document's ruler guides
- where: apps/guide-stoat/src/steps/31-themes/Stoat.tsx:185 (StoatEditor)
- scenario: Drag a guide off a ruler in one document, then use File → Open to load a different saved document. The old guide remains visible and pulls drags in the loaded document. Open replaces the scene in place, while the mounted ruler hook retains its guide store and receives no notification of the replacement.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/commands.ts, apps/guide-stoat/src/steps/23-containers/rulers.ts
- size: function
- cause: guide state survives document replacement
- confidence: sure

## The Commands palette offers a handle command that does nothing
- where: apps/guide-stoat/src/steps/31-themes/connect.ts:107 (grabHandleAction)
- scenario: Open Commands and search for “Grab connection handle.” The palette lists the registered immediate action as runnable. Activating it runs an empty callback. This action only has a purpose as the handler for a claimed click on a connection handle.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/31-themes/CommandDialogs.tsx
- size: function
- cause: click absorber exposed as a runnable command
- confidence: likely

## Files read

apps/guide-stoat/src/steps/31-themes/Stoat.tsx
apps/guide-stoat/src/steps/31-themes/StoatMenuBar.tsx
apps/guide-stoat/src/steps/31-themes/connect.ts
apps/guide-stoat/src/steps/31-themes/cursors.ts
<!-- done: 4 findings, files read: 4 -->
