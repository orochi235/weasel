## A pose run can cover a gesture override acquired during frame production
- where: packages/core/src/domains/poseRun/usePoseRun.ts:189 (tick)
- scenario: A producer coordinates a drag by publishing its first override during step, then returns a layout pose for that same node. The run captured pinned before calling step and publishes its own new override above the drag. The node should remain at the drag pose from the moment the drag owns it.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/poseRun/usePoseRun.ts
- size: function
- cause: pin ownership snapshot predates caller code
- confidence: sure

## Rapid presentation steps can zoom back in with the zoom-out-only fit
- where: packages/core/src/domains/presentation/presentationStep.ts:112 (stepPresentation)
- scenario: Start on a small page at scale 1, then advance to a large page whose fit needs scale 0.25. While the glide is still at scale 0.8, advance again to a small page that fits at scale 0.8. The next page is chosen relative to the large page's pending target, but its fit uses the intermediate scale and ends at 0.8. Waiting for the same first step to finish yields 0.25. With `fit.zoom: 'out'`, the next step should carry forward the pending target's zoom constraint.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/presentation/presentationStep.ts
- size: function
- cause: navigation and fitting use different reference views
- confidence: sure

## A marker drag gives a replacement source the previous source's aim
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: Begin dragging a marker for a zoomed-in view, then change the marker's `source` prop to a zoomed-out view while keeping its id and target. The next move writes the first view's press-time extent and flips into the replacement, abruptly changing its zoom and position. A move must preserve the replacement's own aim geometry or end the old grab.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewMarker.ts
- size: function
- cause: live writer paired with a different source's captured aim
- confidence: sure

## Entered boolean chrome reads stored visibility while the boolean reads preview visibility
- where: packages/core/src/domains/selection/enteredOperands.ts:30 (enteredOperandOutlines)
- scenario: Enter a boolean group and call `scene.overrides.hold().show` with a child entry carrying `hidden: true`. The effective boolean derivation drops the child, but the chrome still draws its outline because the walk checks `scene.get(child).hidden`. Conversely, preview-showing a stored-hidden child puts it in the result without its operand outline.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/selection/enteredOperands.ts
- size: line
- cause: visibility read bypasses the effective dependency node
- confidence: sure

## Reparenting can change entered-group scope without invalidating it
- where: packages/core/src/domains/selection/enteredGroupScope.ts:40 (createEnteredGroupScope)
- scenario: Enter a group, subscribe to its scope, then move a mark out of that group with `scene.move`. The mark switches from lit and interactive to dim and out of scope, but the entered id stays the same, so the entered store sends no event and the scope version does not advance. A subscriber or cache using the documented NodeScope contract retains the previous answer.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/selection/enteredGroupScope.ts
- size: function
- cause: invalidation watches entered id only
- confidence: sure

## Custom presentation pages still require a scene dependency
- where: packages/core/src/domains/presentation/presentationContribution.ts:69 (presentationAction)
- scenario: Install the contribution on a surface dispatcher with a view dependency and supply `pages: () => pages` from the host. The callback and the view provide everything needed to navigate, but routing disables both actions for a missing scene before consulting the callback.
- evidence: read
- severity: low
- fix: packages/core/src/domains/presentation/presentationContribution.ts
- size: line
- cause: default page provider's dependency required for custom providers
- confidence: likely

## Presentation step accepts competing destinations and silently drops one
- where: packages/core/src/domains/presentation/presentationContribution.ts:46 (requestOf)
- scenario: Bind `present.step` with `{ by: 1, end: 'last' }`. Its action schema allows both properties, although the action documents a single variant. The binding jumps to the last page and silently ignores `by`. The binding types should reject competing destination fields, including combinations with the legacy `to` alias.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/actionParamSchema.ts, packages/core/src/domains/presentation/presentationStep.ts
- size: design
- cause: action params permit overlapping variants
- confidence: sure

## Hidden-source chrome can reveal a source the effect no longer hides
- where: packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts:36 (useEffectSourcesLayer)
- scenario: Move a source hidden by a path effect into a hidden parent, then clear the source's own hidden flag without deleting the effect. Selecting the effect still draws the source outline because `sc.isHidden` is true through the parent. The effect has stopped hiding the source, as the own-flag check in `hiddenSourcesTakenWith` recognizes.
- evidence: read
- severity: low
- fix: packages/core/src/domains/pathEffects/useEffectSourcesLayer.ts
- size: line
- cause: effective visibility mistaken for effect-owned hiding
- confidence: sure

## Marker hit testing treats clipped-away frame area as available to the view
- where: packages/core/src/domains/viewports/viewMarker.ts:158 (grabViewMarker)
- scenario: Nest a 200×100 target so its parent clips it to the leftmost 100×100. A marker spanning exactly that visible 100×100 covers every available target pixel, yet the hit test measures 50% coverage against the full rectangle and grabs its center. The advertised rim-only behavior should leave those interior presses to the target when the marker fills its visible frame.
- evidence: read
- severity: low
- fix: packages/core/src/domains/viewports/aim.ts, packages/core/src/canvas/viewMarkers.ts
- size: design
- cause: coverage calculation lacks the target's visible clip
- confidence: sure

## Marker dragging drops the pointer-up position
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:45 (createViewMarkerDragAction)
- scenario: Drag a minimap marker and release after the pointer has traveled beyond the last delivered move. Routing supplies the release coordinates in the end context, but this handle only consumes move contexts. The source stops at the last move instead of the release point. The normal viewport drag expressly handles this same input sequence.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewMarkerDrag.ts
- size: function
- cause: missing commit-end position update
- confidence: sure

## Scene replacement can call the pose producer after synchronous cancellation
- where: packages/core/src/domains/poseRun/usePoseRun.ts:181 (tick)
- scenario: Switch scenes during a run with published poses. The next tick drops the old scene's hold, which synchronously notifies override subscribers. A subscriber responding to that drop can cancel the run, but the interrupted tick still creates a hold in the new scene and calls `step` before checking that the run ended. A producer such as diagram live layout may itself publish route previews, so discarding its returned poses does not undo the callback's effects.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/poseRun/usePoseRun.ts
- size: function
- cause: run identity unchecked after notifying old-scene cleanup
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

<!-- done: 11 findings, files read: 19 -->
