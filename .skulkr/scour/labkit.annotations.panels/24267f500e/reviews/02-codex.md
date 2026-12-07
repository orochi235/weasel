## Annotation Options previews share one target element ref
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Mount DrawingTool and Selection together on a story gallery page. Both trials read the same ref, so both overlays can measure the last mounted pane. Unmounting either pane can clear the ref even while the other pane remains mounted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-scoped DOM ref shared across trials
- confidence: sure

## Interact mode keeps the annotation dispatcher in the keyboard path
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Switch a pane with selected marks to Interact, then tab to its annotation box and press Delete. Pointer pass-through still leaves a focusable annotation application with Select bound to its input, so keyboard input can edit marks while the rail is in Interact mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle gating only applies to pointer hit testing
- confidence: likely

## Palette undo bursts can merge edits across changes of trial selection
- where: packages/labkit/src/annotations/AnnotationOptions.tsx:80 (selectionBar)
- scenario: Open two copies of a saved trial with the same mark IDs. Restyle width on a mark in the first trial, clear that selection and restyle its counterpart in the second, then switch selection back and edit width in the first again. If each edit is within the burst window, the palette hands out one key because both selections serialize identically. Undo in the first trial can roll back both its edits in one step even though the selection changed between them.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection scope omits store identity
- confidence: likely

## Targets that wait for a DOM ref never get an initial overlay
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:79 (AnnotationTargets)
- scenario: An instrument returns an empty target list while its picture ref is null and declares the target after mounting, using the element's measured content dimensions. The first render sees no targets, so the commit observes no elements and nothing asks for targets again until an unrelated render.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target discovery depends on observing already discovered targets
- confidence: sure

## Removing a target element can leave its annotation hit box behind
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)
- scenario: Conditionally remove a picture while keeping its target declaration and ref object, as when a trial temporarily hides a pane. The tile unregisters after the ref clears, but the overlay retains its last positive placement and the unscoped surface still answers in-scope. The old input box remains over the vacated area and can intercept drawing or clicks.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayPlacement.ts, packages/labkit/src/annotations/overlayTile.ts
- size: function
- cause: cached placement has no tile-removal invalidation
- confidence: sure

## An earlier export can dismiss a newly opened export panel
- where: packages/labkit/src/annotations/ExportMenu.tsx:100 (ExportMenu)
- scenario: Start a slow export, dismiss the panel, then reopen it to prepare the next export. Completion of the earlier export calls setOpen(false) and closes the new panel while its settings are being edited.
- evidence: read
- severity: low
- fix:
- size: function
- cause: asynchronous completion has no open-session guard
- confidence: sure

## An unrecognized saved status displays as if it were unset
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Reopen a trial whose saved mark has a status that was removed from an instrument's vocabulary. The select receives a value with no option and falls back to the first option, the unset placeholder. The stored mark still carries its old status, and choosing the already displayed placeholder cannot fire a change to clear it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled select omits the stored value from its options
- confidence: sure

## The options palette can put controls outside a narrow lab
- where: packages/labkit/src/annotations/AnnotationOptions.less:5 (.lk-annotation-options)
- scenario: Embed a lab in a narrow sidebar and activate a tool with several option controls. The panel takes the controls' max-content width even when it exceeds the lab's width. Corner placement can move the panel but cannot shrink it, so some controls can extend beyond the visible workspace instead of fitting or scrolling within the bar.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: intrinsic panel width has no container-relative cap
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
