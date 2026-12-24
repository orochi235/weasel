## Links point backward while their boxes partially overlap
- where: apps/guide-stoat/src/steps/40-export/link.ts:31 (endsOf)
- scenario: Connect two 120-unit-wide boxes with centers 90 units apart on the same horizontal line. Each center lies outside the other box, so both edge intersections are accepted. The source edge is 60 units from its center and the target edge is only 30 units from the source center. The arrow crosses the overlap backward and points into the source. The connector should be suppressed when there is no forward gap between the intersected edges.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no check for reversed edge order
- confidence: sure

## The history slider announces a fill the box does not have
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:90 (HistoryBar)
- scenario: Paint Start with a custom color outside BOX_COLORS. The slider reads and announces the first preset as the current fill because colorIndexOf returns -1 and the toolbar clamps it to zero. It should represent the absence of a matching preset. Deleting Start or opening a document without Start also leaves the same enabled control, whose edits then do nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing target and unmatched fill collapse to the first preset
- confidence: sure

## A pending Open can overwrite a newer document
- where: apps/guide-stoat/src/steps/40-export/file.ts:36 (openFromFile)
- scenario: Choose a large Stoat JSON file, then use New or Open large document while the file's asynchronous text read is pending. Those commands synchronously replace the contents of the same scene. When the earlier read completes, Open still loads its snapshot and history into that scene, silently replacing the newer document. An outstanding read should be invalidated when a newer document replacement wins.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/commands.ts
- size: design
- cause: asynchronous load has no document replacement guard
- confidence: sure

## Guides survive document replacement after their undo entries disappear
- where: apps/guide-stoat/src/steps/40-export/rulers.ts:13 (useRulers)
- scenario: Drag a guide from a ruler and choose New. Stoat replaces the scene contents and clears the scene history, but the guide store remains mounted. The previous document's guide stays visible and attracts snaps in the new document, and its creation can no longer be undone. Document replacement should reset the outgoing document's guides.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/40-export/Stoat.tsx
- size: function
- cause: guide store lifetime outlasts the document it edits
- confidence: sure

## Canceling a color drag leaves its history entry open
- where: apps/guide-stoat/src/steps/40-export/toolbars.tsx:104 (HistoryBar)
- scenario: Move Start's color thumb and let the browser cancel the pointer gesture, then immediately drag the thumb again. Each move directly changes the scene using the same coalesce key. The slider's cancel path calls onCancel instead of onChange, so the first drag leaves its writes unsealed and the next drag can merge into them. Each drag needs its own undo boundary.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: history seals on release only
- confidence: sure

## Files read

apps/guide-stoat/src/steps/40-export/exporting.ts
apps/guide-stoat/src/steps/40-export/file.ts
apps/guide-stoat/src/steps/40-export/fonts.ts
apps/guide-stoat/src/steps/40-export/handle.ts
apps/guide-stoat/src/steps/40-export/icons.ts
apps/guide-stoat/src/steps/40-export/label.ts
apps/guide-stoat/src/steps/40-export/lane.ts
apps/guide-stoat/src/steps/40-export/large.ts
apps/guide-stoat/src/steps/40-export/link.ts
apps/guide-stoat/src/steps/40-export/menus.ts
apps/guide-stoat/src/steps/40-export/paint.ts
apps/guide-stoat/src/steps/40-export/prefs.ts
apps/guide-stoat/src/steps/40-export/preset.ts
apps/guide-stoat/src/steps/40-export/properties.ts
apps/guide-stoat/src/steps/40-export/rulers.ts
apps/guide-stoat/src/steps/40-export/shell.ts
apps/guide-stoat/src/steps/40-export/stencilDrop.ts
apps/guide-stoat/src/steps/40-export/stencilHandler.ts
apps/guide-stoat/src/steps/40-export/stencils.ts
apps/guide-stoat/src/steps/40-export/theme.ts
apps/guide-stoat/src/steps/40-export/toolbars.tsx
apps/guide-stoat/src/steps/40-export/tools.ts

<!-- done: 5 findings, files read: 22 -->
