## Interact leaves the annotation editor in the keyboard focus order
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Select a mark, switch to Interact, then Tab to the visible target and press Delete. The idle box still has tabIndex 0 and hosts the Select tool with editing actions, so it can receive keyboard editing input. Interact should leave the underlying instrument in control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle gating only covers pointer hit testing
- confidence: sure

## Annotation options stories share a single target element ref
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Render DrawingTool and Selection together in a docs view, or add a second Picture trial in one story. Both panes assign the same ref, so a target lookup can point both overlays to the last attached pane. Unmounting one pane can also clear the other pane's ref. Each trial should track its own element.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-scoped DOM ref reused across trials
- confidence: sure

## Targets appearing in a child-only commit can stay unobserved and unpainted
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)
- scenario: An instrument body owns local loading state and conditionally mounts its target div when loading completes. The initial effects see a null ref. The body alone then commits the div, so neither the sibling's observation effect nor the overlay's tile registration effect reruns. The target stays absent until an unrelated render. The annotation surface should follow the declared target when it attaches.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts
- size: design
- cause: polls ref identity only on the observer component's commits
- confidence: sure

## A detached target leaves a live input box at its last position
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)
- scenario: Keep a target declaration but conditionally remove its element in a trial state update. Tile registration releases the element, and surface delivery skips tiles with no rect, so placement retains its last positive-size rectangle. In the unscoped lab the input remains visible and intercepts presses over whatever occupies the old position. It should stop taking input when its target detaches.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayPlacement.ts
- size: function
- cause: last placement is reused after tile removal
- confidence: sure

## Completing an export closes a newly reopened panel
- where: packages/labkit/src/annotations/ExportMenu.tsx:101 (ExportMenu)
- scenario: Start a download from a target with a slow async base, dismiss the popup, reopen it, and choose another target or format while the first download finishes. Its success callback closes the current popup and drops the user's place. Completion should close only the popup session that launched the capture.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completion callback has no popup session identity
- confidence: sure

## Retired statuses appear cleared and cannot be cleared directly
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Load a saved mark with status “reviewed” after that status was removed from the instrument's vocabulary while other statuses remain. The controlled select has no matching option and displays the first option, “—”, even though the stored status remains “reviewed”. Choosing the already-selected “—” does not fire a change, so the user must first assign another status to clear it. The list should show the stored status and allow clearing it in one action.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stored status has no corresponding option
- confidence: sure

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

<!-- done: 6 findings, files read: 10 -->
