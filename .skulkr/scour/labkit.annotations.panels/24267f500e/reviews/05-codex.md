## Interact mode still lets keyboard users operate the annotation Select tool
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:126 (AnnotationOverlay)
- scenario: Select a mark, switch the rail to Interact, then Tab to the overlay and press Delete. The overlay remains focusable and its dispatcher has Select active, so an annotation editing shortcut can still act on the mark. Interact should hand input to the instrument.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/Annotations.less if input gating also changes the stylesheet
- size: function
- cause: idle mode only disables pointer hit testing
- confidence: sure

## Simultaneous options stories annotate the same DOM pane
- where: packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)
- scenario: Render DrawingTool and Selection together in a story gallery. Both instruments return the same ref object from targets, so the later mount overwrites the pane element used by the earlier story. Each story should resolve its own target even when previewed alongside another.
- evidence: read
- severity: low
- fix:
- size: function
- cause: module-level ref shared by mounted stories
- confidence: sure

## A target attached by instrument-local state can remain unobserved
- where: packages/labkit/src/annotations/AnnotationTargets.tsx:52 (useTargetChanges)
- scenario: Declare a target with a stable ref, initially render a loading placeholder, and mount the target element after a fetch resolves in the instrument body. If only the body updates, AnnotationTargets has no commit on which to read the newly attached ref. The element receives neither resize nor scroll observation, and its overlay can stay absent until an unrelated trial render.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayTile.ts, packages/labkit/src/annotations/types.ts
- size: design
- cause: observing ref attachment only on observer-owner commits
- confidence: sure

## A detached target leaves an interactive overlay at its last position
- where: packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)
- scenario: Leave a target declared with a stable id, remove its DOM element during a trial update, and put a different control at its old position. The tile is released, but the surface skips painters for removed tiles, so the overlay keeps its last positive-size placement. With scope unrestricted and an annotation tool armed, the old box can intercept clicks on the new control.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/overlayPlacement.ts, packages/labkit/src/annotations/overlayTile.ts
- size: function
- cause: cached placement survives tile removal
- confidence: sure

## The selection palette edits a color that a status can override
- where: packages/labkit/src/annotations/AnnotationOptions.tsx:78 (selectionBar)
- scenario: Select a red mark and a green mark whose colors come from their statuses and whose stored colors are the same. The palette displays a single color rather than mixed colors. Changing it updates each mark's stored color, but their painted colors stay red and green because drawOne resolves the status color first.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/selectionStyle.ts, packages/labkit/src/annotations/labMarkStores.ts
- size: design
- cause: palette reads stored color while rendering prioritizes status color
- confidence: sure

## A pending export can close a newly reopened panel
- where: packages/labkit/src/annotations/ExportMenu.tsx:100 (ExportMenu)
- scenario: Start a slow download, dismiss the callout, reopen it, and choose another target or format. When the first download resolves, its completion closes the panel the user just reopened. A failure from that download likewise appears under whichever settings the reopened panel now holds.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completion writes to panel state without tracking the originating open session
- confidence: sure

## A retired status makes a mark appear to have no status and prevents clearing it
- where: packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)
- scenario: Load a saved mark with status 'review' after the instrument renames that status to 'pending'. With no matching option, the single-select falls back to the first option, '—', even though the stored status is still 'review'. Choosing the already displayed '—' fires no change, so the user cannot clear the retired status directly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled select has no option matching the persisted value
- confidence: sure

## The export menu disables a target that the capture API accepts
- where: packages/labkit/src/annotations/ExportMenu.tsx:161 (ExportMenu)
- scenario: An instrument declares its only target with id '' and a valid content box and base. The menu selects that target, and capture('') resolves it by exact id, but Download and Copy are disabled and the run callback also rejects the id. The menu's no-target sentinel is null.
- evidence: read
- severity: low
- fix:
- size: line
- cause: target presence checked by truthiness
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

<!-- done: 8 findings, files read: 10 -->
