## A pose run can take over an override acquired during its producer callback
- where: packages/core/src/domains/poseRun/usePoseRun.ts:182 (tick)
- scenario: On its first frame, a producer synchronously starts another pose writer through the documented scene override hold, then yields a pose for the same node as part of its frame. The pinned map was read before the producer ran, so the run installs a new topmost override over the other writer's pose. It should leave the newly owned node alone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: override ownership snapshot predates the producer callback
- confidence: sure

## An entered boolean group's own clip is ignored by its operand outlines
- where: packages/core/src/domains/selection/enteredOperands.ts:42 (enteredOperandOutlines)
- scenario: Give the outermost entered boolean group a custom rectangular clip and place a rectangle across its boundary. The operand chrome outlines the full rectangle because the walk starts with no clip. It should cut the outline to the holding group's clip, as it does when the same clip is on an inner group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: initial walk omits the outermost group's clip
- confidence: sure

## A rotated derived node supplies its unrotated path to downstream effects
- where: packages/core/src/domains/pathEffects/readSource.ts:45 (readShape)
- scenario: Apply a path effect to a derived mark with an asymmetric path and a quarter-turn in its own pose. The renderer applies that turn around the pose center, but the downstream effect and hidden-source chrome use the raw derivation. They should use the turned outline. An override path already arrives framed through pathAsPainted, so applying the turn indiscriminately would break that case.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/effectivePose.ts, packages/core/src/canvas/derivedPath.ts
- size: design
- cause: derived paths and already-framed override paths arrive through the same member
- confidence: sure

## The documented present.go end request is rejected by typed callers
- where: packages/core/src/domains/presentation/presentationContribution.ts:108 (createPresentationContribution)
- scenario: Invoke `present.go` with `{ end: 'last' }` through the typed action params. The presentation guide documents this request and requestOf handles it, but ActionParams for present.go declares only to, so the typed call fails. The schema should expose the documented end request.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/actionParamSchema.ts
- size: design
- cause: the action's param declaration omits an implemented field
- confidence: sure

## Replacing a grabbed marker's source copies the previous source's extent
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: While dragging a detached minimap marker, replace its source with another writable pane at a different location or zoom. The next move passes the original pane's translated aim to the replacement's writer, overwriting its zoom and jumping to the old pane's location. Continue using the replacement aim as the baseline or end the old grab when the source changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the writer is refreshed but the aim remains the press-time source's
- confidence: sure

## Marker dragging drops movement delivered on pointer release
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:45 (createViewMarkerDragAction)
- scenario: Drag a marker past the threshold and release at a different position from the last pointermove, as can happen with sampled input. The dispatcher supplies the release coordinates to onEnd, but the action handles only onMove. The aim stops at the last move rather than the release point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: no commit handler consumes the final pointer sample
- confidence: sure

## Entered-group scope leaves its version unchanged when a node crosses the scope
- where: packages/core/src/domains/selection/enteredGroupScope.ts:26 (createEnteredGroupScope)
- scenario: Enter group A, subscribe to the scope, and reparent a mark from the scene root into A. Its alpha goes from dim to full and hit eligibility goes from false to true, but the scope emits no event and returns the same version because the entered id stayed A. A reader using the NodeScope version to cache these answers keeps the old values.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: invalidation tracks entered identity without tracking scene membership
- confidence: sure

## Files read

packages/core/src/domains/pathEffects/hiddenSources.ts
packages/core/src/domains/pathEffects/index.ts
packages/core/src/domains/pathEffects/readSource.ts
packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts
packages/core/src/domains/poseRun/index.ts
packages/core/src/domains/poseRun/usePoseRun.ts
packages/core/src/domains/presentation/index.ts
packages/core/src/domains/presentation/presentationContribution.ts
packages/core/src/domains/presentation/presentationStep.ts
packages/core/src/domains/selection/enteredGroupFrame.ts
packages/core/src/domains/selection/enteredGroupScope.ts
packages/core/src/domains/selection/enteredOperands.ts
packages/core/src/domains/viewports/aim.ts
packages/core/src/domains/viewports/index.ts
packages/core/src/domains/viewports/viewMarker.ts
packages/core/src/domains/viewports/viewMarkerDrag.ts
packages/core/src/domains/viewports/viewResolver.ts
packages/core/src/domains/viewports/viewportLayer.ts
packages/core/src/domains/viewports/viewportLayer.typetest.ts
<!-- done: 7 findings, files read: 19 -->
