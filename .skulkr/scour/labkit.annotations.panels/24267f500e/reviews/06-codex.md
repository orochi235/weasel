## Interact mode leaves a keyboard-active annotation surface
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Draw and select a mark, switch to Interact, then Tab to the annotation surface and press Delete. The pane remains focusable and still runs the Select tool, so its keyboard bindings can edit marks even though Interact is meant to hand control back to the instrument.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/AnnotationOverlay.tsx
- size: function
- cause: idle state disables pointer hit-testing only
- confidence: sure

## A target mounted by descendant state can remain unobserved
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)
- scenario: An instrument declares a stable target ref and initially shows a loading placeholder. A child resolves its own load and mounts the ref-bearing element without rerendering the trial. The initial effects saw a null ref, and this child-only commit runs none of the annotation effects. The target acquires neither an observed element nor an overlay tile until an unrelated trial update.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/AnnotationTargets.tsx, packages/labkit/src/annotations/overlayTile.ts
- size: design
- cause: ref changes are discovered only on annotation component commits
- confidence: sure

## Concurrent annotation stories share the same target element ref
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Mount two variants together in a story comparison. Both picture elements write to the same module-level ref, so a target resolver can return the other story's picture. Unmounting either variant can clear the ref while the other picture is still mounted.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/AnnotationOptions.stories.tsx
- size: function
- cause: module-scoped DOM ref shared across story instances
- confidence: sure

## Removing a target element can leave its old input box over the replacement UI
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:122 (AnnotationOverlay)
- scenario: A trial switches from its picture to a placeholder while still declaring the same target id with a now-null ref. Even when the trial rerenders and the tile is released, the surface no longer dispatches its painter, so the overlay keeps its last measured rectangle. With no surface scope and an annotation tool armed, the old box still intercepts presses at that rectangle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/AnnotationOverlay.tsx, packages/labkit/src/annotations/overlayPlacement.ts
- size: function
- cause: removing a surface tile does not invalidate retained placement
- confidence: sure

## An export failure is attributed to settings the user has already changed
- where: packages/labkit/src/annotations/ExportMenu.tsx:73 (useCaptureRun)
- scenario: Start downloading from a target whose image promise takes time, then select a different target while the download runs. If the original capture rejects, its error appears beside the newly selected target. Changing the target or format after a failure likewise leaves that error attached to the new settings until another capture is attempted.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/ExportMenu.tsx
- size: function
- cause: capture errors are stored without the request they describe
- confidence: sure

## A retired status looks cleared but cannot be cleared directly
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Reopen persisted marks after an instrument removes a status from its vocabulary while retaining other statuses. The controlled select has no option matching the stored id, so it displays the first option, the clear dash. Choosing that already-selected dash does not fire a change, leaving the original status in the store. The user must assign another status before clearing it.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/MarkList.tsx
- size: function
- cause: missing option for a stored status outside the current vocabulary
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
