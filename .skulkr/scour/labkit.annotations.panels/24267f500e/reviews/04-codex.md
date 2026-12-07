## Targets attached by a child-only render can stay unobserved
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)
- scenario: An instrument declares a stable ref whose element appears after an image load updates local component state. At the annotation component's initial commit the ref is null, and the later child-only commit does not run the annotation component's effect. The new element gets no resize observer or scroll listener and can remain without an overlay until an unrelated render.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts
- size: design
- cause: ref attachment only sampled during annotation commits
- confidence: sure

## Concurrent story instances share a target element ref
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Render DrawingTool and Selection together in a story gallery. Both panes write the same module-level ref, so a story can register the other story's pane as its annotation target. Unmounting one pane can also clear the surviving story's ref.
- evidence: read
- severity: low
- size: line
- cause: module-level DOM ref shared across mounts
- confidence: sure

## A detached target can leave an interactive overlay at its old bounds
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)
- scenario: Hide a pane by unmounting its element in a trial render while its capability continues to return the stable target descriptor in anticipation of remount. The tile unregisters, but the surface no longer calls its painter and the last positive placement remains. With Select armed and no lightbox scope, the transparent overlay still covers the old rectangle and intercepts clicks.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts, packages/labkit/src/annotations/overlayPlacement.ts
- size: function
- cause: last placement remains valid after tile release
- confidence: sure

## Interact mode leaves annotation keyboard shortcuts reachable
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:121 (AnnotationOverlay)
- scenario: Select a mark, switch to Interact, and Tab onto the annotation overlay. Pointer events pass through, but the overlay is still a tab stop and its canvas still runs the Select tool with editing bindings. Backspace can delete the selected mark while the lab is in Interact mode.
- evidence: read
- severity: medium
- size: function
- cause: idle mode disables pointer hit testing only
- confidence: sure

## Annotation point shape registration affects unrelated scenes
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:75 (AnnotationOverlay)
- scenario: Mount an annotating trial beside a separate scene that uses a marks layer with point records carrying a string target. Labkit's high-priority global matcher also claims those nodes and applies its point painter and hit geometry while the annotation overlay is mounted. Registration in the annotation scene would leave the other scene's behavior stable.
- evidence: read
- severity: low
- size: function
- cause: annotation-specific shape registered in the default registry
- confidence: sure

## Restyling selections across trials takes multiple undos
- where: packages/labkit/src/annotations/AnnotationOptions.tsx:89 (selectionBar)
- scenario: Select a mark in each of two trials and change their width once in the shared palette. The loop changes both, but the common key is grouped separately in each trial's mark history. Undo in one trial only reverts that trial's mark, even though the palette treats the edit as one selection burst.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/history.ts, packages/labkit/src/trial/useTrialUndo.ts
- size: design
- cause: one palette edit fans out to independent histories
- confidence: sure

## A previous capture closes a reopened export popover
- where: packages/labkit/src/annotations/ExportMenu.tsx:71 (useCaptureRun)
- scenario: Start an export whose base image is slow, dismiss the popover, and reopen it to choose the next target. When the first capture finishes, its callback closes the newly opened popover and interrupts the selection. Completion should apply to the popover opening that started the export.
- evidence: read
- severity: low
- size: function
- cause: asynchronous completion has no popover instance check
- confidence: sure

## Export choices can lag DOM-driven target changes
- where: packages/labkit/src/annotations/ExportMenu.tsx:98 (ExportMenu)
- scenario: A target capability offers a second pane when a measured target element gets wide enough. Resize the element without changing trial state or config while Export is open. AnnotationTargets re-reads the capability on resize, but ExportMenu only re-renders on its own state changes or store notifications, so the new pane can stay absent from the open target selector.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/AnnotationTargets.tsx, packages/labkit/src/trial/useTrialMarks.ts
- size: design
- cause: target geometry refresh stays local to overlay rendering
- confidence: sure

## An obsolete status looks cleared and cannot be cleared directly
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Load a mark saved with status reviewed after the instrument replaces that status with approved. The select has no matching option, so it displays the first option, the clear placeholder, while the mark still carries reviewed. Choosing the already displayed placeholder produces no change event, so the user must assign another status before clearing it.
- evidence: read
- severity: low
- size: line
- cause: stored status missing from the select's options
- confidence: sure

## Annotation hooks lose the receiver of an API's subscribe method
- where: packages/labkit/src/annotations/AnnotationsContext.ts:14 (useMarkVersion)
- scenario: Supply the exported provider with a class implementing AnnotationsApi whose subscribe method uses this.listeners. React calls the extracted method without its receiver and the hook throws during subscription. Other API reads invoke methods on the instance and work with the same implementation.
- evidence: read
- severity: low
- size: function
- cause: receiver-dependent method passed as a bare callback
- confidence: sure

## Export disables a declared target with an empty ID
- where: packages/labkit/src/annotations/ExportMenu.tsx:161 (ExportMenu)
- scenario: Declare a single target with id set to the empty string and a valid base image. The store can find and capture that target by exact ID, but the menu disables Download and Copy and the run guard would also return early. Only null denotes the absence of a target in this component.
- evidence: read
- severity: low
- size: function
- cause: truthiness checks conflate the empty ID with no target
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

<!-- done: 11 findings, files read: 10 -->
