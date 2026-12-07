## Two mounted AnnotationOptions stories share the same annotation target element
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Mount DrawingTool and Selection together in a story gallery. Both instruments attach the same object ref, so both overlays read whichever pane attached last. Unmounting either can clear the ref even while the other pane is still mounted. Each story should measure and annotate its own pane.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: module-scoped DOM ref
- confidence: sure

## The idle annotation layer still takes keyboard focus
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Switch to Interact and Tab through a trial. Each visible annotation target still adds an invisible application tab stop for the Select canvas even though the overlay passes pointer input through. Interact should leave keyboard navigation to the instrument too.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: idle state gates pointer hit testing only
- confidence: sure

## Targets attached by a body-only commit can remain unobserved
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)
- scenario: An instrument body initially renders a loading state, then its own state or Suspense reveal mounts the target div. AnnotationTargets is a sibling of the body and does not commit in that update. The initial effect found a null ref, so no observed element can trigger another render, and the canvas overlay also never registers the tile until a separate trial render happens. Marks should become available when the pane mounts.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts
- size: design
- cause: object ref reconciliation runs only on sibling commits
- confidence: sure

## Point annotation registration changes shape lookup in other scenes
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:75 (AnnotationOverlay)
- scenario: A host uses a normal-priority shape painter for its own point nodes on a marks layer, with string target metadata. Mount a lab annotation pane beside that scene. The lab's high-priority default registration now claims the host's points and can change their paint and hit geometry for as long as the pane is mounted. Only the pane's mark scene needs this painter.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: scene-specific painter installed in the default registry
- confidence: sure

## A finished export closes a later opening of the menu
- where: packages/labkit/src/annotations/ExportMenu.tsx:71 (useCaptureRun)
- scenario: Start a download whose target is still preparing its image, dismiss the panel, and reopen it to change the target or format. The earlier download finishes and closes the reopened panel. If it fails instead, its error is displayed beside the new selection. Completion feedback should apply to the panel session that started the operation.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: asynchronous completion has no panel-session identity
- confidence: sure

## Export disables a declared target with an empty ID
- where: packages/labkit/src/annotations/ExportMenu.tsx:66 (useCaptureRun)
- scenario: Supply an annotation target with id '' and a base picture. The target lookup in the store accepts it and capture('') can export its picture, but both menu buttons are disabled and the runner returns early. The empty string is a valid store lookup here, while null represents no choice in the menu.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: truthiness check conflates empty ID with no target
- confidence: sure

## Saved statuses missing from the vocabulary look cleared and cannot be cleared directly
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Reload a saved mark carrying status 'reviewed' after the instrument replaces that status with 'approved' and 'rejected'. There is no option matching the controlled value, so the single-select shows its first option, the clear placeholder. Picking that already selected option does not emit a change, leaving 'reviewed' in the store and in status queries. The UI should represent the missing status separately and let the user clear it directly.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: controlled value missing from options
- confidence: sure

## Grouped mark edits can undo out of order with an intervening trial edit
- where: packages/labkit/src/annotations/MarkList.tsx:54 (MarkList)
- scenario: Edit a mark's title, trigger an undoable trial config change, and edit the title again within the gesture interval. The list hands out the same key since it only compares field, mark ID and elapsed time. MarkHistory keeps its open group through the config edit and the merged mark entry keeps its old position. Trial Undo then chooses the config change before the later title edit. The later title edit should be its own step. Selection restyling passes keys through the same gesture helper.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/markGesture.ts, packages/labkit/src/annotations/AnnotationOptions.tsx, packages/labkit/src/trial/useTrialUndo.ts
- size: design
- cause: coalescing ignores intervening steps in the trial history
- confidence: likely

## Files read
packages/labkit/src/annotations/AnnotationOptions.less
packages/labkit/src/annotations/AnnotationOptions.stories.tsx
packages/labkit/src/annotations/AnnotationOptions.tsx
packages/labkit/src/annotations/AnnotationOverlay.tsx
packages/labkit/src/annotations/AnnotationTargets.tsx
packages/labkit/src/annotations/Annotations.less
packages/labkit/src/annotations/AnnotationsContext.ts
packages/labkit/src/annotations/ExportMenu.tsx
packages/labkit/src/annotations/MarkList.tsx
packages/labkit/src/annotations/calibration/Calibration.less
<!-- done: 8 findings, files read: 10 -->
