## Annotation Options stories share a single target ref across independent labs
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Mount DrawingTool and Selection together in a story gallery. Both labs write the same paneRef, so a lab can register the other lab's pane as its target. Unmounting either story can also clear the ref used by the surviving lab.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-scoped DOM ref
- confidence: sure

## Interact mode leaves the annotation overlay in the keyboard tab order
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Choose Interact and tab through a visible target. The transparent annotation application still takes focus even though the user is interacting with the underlying instrument. The idle CSS only suppresses pointer input, and the overlay still mounts a dispatcher with Select as its fallback tool.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: idle state gates pointer input only
- confidence: sure

## Targets mounted after the parent commits can remain unobserved
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:50 (useTargetChanges)
- scenario: An instrument child starts with a placeholder and mounts its declared target ref after a fetch using local component state. Neither AnnotationTargets nor AnnotationOverlay needs to commit when the child swaps in the element. Both effects have already seen a null ref, so the target stays unregistered and cannot be annotated until an unrelated render.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts, packages/labkit/src/annotations/types.ts
- size: design
- cause: ref attachment tracked only on unrelated React commits
- confidence: sure

## Removing the last annotation overlay can leave its marks on the shared buffer
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:88 (AnnotationOverlay)
- scenario: Draw a mark in a lab with one target and turn off View → Marks while the surface stays the same size. The overlay unregisters its tile and its clear callback before the retile frame. LabSurface only resets buffers when their dimensions change, so the last annotation pixels can survive the switch.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayCanvas.ts, packages/labkit/src/surface/tiledSurface.ts
- size: function
- cause: buffer clear ownership ends before the final retile
- confidence: sure

## Overlapping annotation canvases erase each other's marks
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:139 (AnnotationOverlay)
- scenario: Declare a diagram as a target and an inset inside it as another target. Draw marks in both scenes in the overlapping area. Each SceneCanvas paints directly into the same buffer and clears its tile before repainting, so redraws in either scene can erase the other scene's marks in the intersection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: independent clears on overlapping rectangles in a shared buffer
- confidence: sure

## Scrolling inside a target's shadow root leaves its declared view stale
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:64 (useTargetChanges)
- scenario: Declare a custom element as the target and compute its shown window from a scroller inside its shadow root. The scroll event does not cross the shadow boundary to the target listener, and a fixed-size target does not resize on scroll. The overlay keeps the old view even as the instrument's content scrolls.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scroll capture assumes a light-DOM subtree
- confidence: sure

## The options palette can extend outside the workspace with controls out of reach
- where: packages/labkit/src/annotations/AnnotationOptions.less:5 (.lk-annotation-options)
- scenario: Open an instrument tool with a long options schema in a narrow lab. The palette claims its max-content width regardless of workspace width. ToolOptionsBar measures against that oversized palette, so its label fitting and internal scrolling do not bring the controls back inside the workspace.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: uncapped intrinsic panel width
- confidence: likely

## An old export completion can close a newly opened panel
- where: packages/labkit/src/annotations/ExportMenu.tsx:71 (useCaptureRun)
- scenario: Start a download whose base loads asynchronously, dismiss Export, and reopen it to inspect or change the choices. Success from the dismissed panel closes the new session even if it is now showing a different target or format.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completion is tied to the component lifetime instead of the panel opening
- confidence: sure

## Export cannot capture a target with an empty string ID
- where: packages/labkit/src/annotations/ExportMenu.tsx:66 (useCaptureRun)
- scenario: An instrument declares a target with id equal to the empty string. The store's capture lookup can resolve that ID, but after choosing the target both export buttons stay disabled, and the handler also treats the ID as no target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness checks conflate a string ID with null
- confidence: sure

## The mark list presents retired status IDs as cleared
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Open saved marks after an instrument replaces the old status reviewed with approved. A mark still carrying reviewed has no matching option, so the native single select displays its first enabled option, the cleared dash. Query still reports reviewed, and selecting the already displayed dash does not fire a change to clear the stored status.
- evidence: read
- severity: low
- fix:
- size: function
- cause: persisted status missing from the current option list
- confidence: sure

## Export can keep an outdated target list after a DOM-only resize
- where: packages/labkit/src/annotations/ExportMenu.tsx:98 (ExportMenu)
- scenario: An instrument's targets callback always returns its main pane and exposes a second target only once the main pane is wide enough. Open Export, then widen the pane with a CSS layout change while trial state and config stay fixed. AnnotationTargets re-reads the callback on resize and mounts the second overlay, but this menu has no notification from that resize. Its open dropdown omits the second pane until some separate render.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/AnnotationTargets.tsx, packages/labkit/src/trial/useTrialMarks.ts
- size: design
- cause: overlay target refresh bypasses the store subscription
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
