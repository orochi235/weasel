## A pose frame can publish over a hold acquired by its producer
- where: packages/core/src/domains/poseRun/usePoseRun.ts:189 (tick)
- scenario: A typed `step` callback starts an interaction by publishing a pose for A through a second `scene.overrides.hold()`, then returns a frame containing A. The pinned map was sampled before the callback, so the run installs its own new override on top of the interaction's pose. A should remain pinned to the other holder when the frame is published.
- evidence: read
- severity: medium
- size: function
- cause: ownership snapshot taken before producer code runs
- confidence: sure

## Presentation can keep advancing to the same page when two pages fit identically
- where: packages/core/src/domains/presentation/presentationStep.ts:71 (pageShown)
- scenario: Supply three pages through the documented custom page list. In a square frame, A and B have the same center and height, but B is narrower. Both are height-limited under the default contain fit. Go to B, then press Next. The fit of A matches the camera exactly, so the step starts at A and reports B again on every press instead of reaching C.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/presentation/presentationContribution.ts
- size: design
- cause: fitted camera used as unique page identity
- confidence: sure

## The entered boolean group outlines operands with stale visibility
- where: packages/core/src/domains/selection/enteredOperands.ts:30 (enteredOperandOutlines)
- scenario: While a boolean group is entered, publish an override with `hidden: true` for one of its ordinarily visible shapes. The derivation reads the shown dependency's hidden flag and drops that operand, but the chrome reads the stored node's flag and still outlines it. An override that shows an ordinarily hidden operand has the reverse problem.
- evidence: read
- severity: medium
- size: line
- cause: stored visibility used instead of shown dependency visibility
- confidence: sure

## A marker drag applies its original source's aim to a replacement source
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: Start dragging a marker that names a 400 × 300 view. During the drag, change its source to a second view showing an 800 × 600 world rect elsewhere. The next move uses the second view's writer but pans the first view's captured aim, so the second view jumps to the first view's location and zoom. The replacement should keep its own extent and camera when taking over the pan.
- evidence: read
- severity: medium
- size: function
- cause: live writer paired with a stale source aim
- confidence: sure

## Marker drags drop the final position carried by pointerup
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:45 (createViewMarkerDragAction)
- scenario: Drag a marker past the threshold, then release at a position beyond the last delivered pointermove. The dispatcher delivers the release coordinates to `onEnd` only. The marker action handles only `onMove`, leaving the source at the last move instead of the release position.
- evidence: read
- severity: low
- size: line
- cause: missing release-position handling
- confidence: sure

## The marker hit predicate throws on non-string discriminators
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:22 (isViewMarkerHit)
- scenario: A host uses the exported `unknown` predicate to classify a hit object from another hit-test system, such as `{ kind: 0 }`. The non-null kind makes the code call a missing `startsWith` method. The predicate should return false for a hit that has no marker discriminator.
- evidence: read
- severity: low
- size: line
- cause: unchecked discriminator type
- confidence: sure

## A painter's effect items are discarded when it has no silhouette
- where: packages/core/src/domains/pathEffects/readSource.ts:28 (readEffectSource)
- scenario: Register a painter with the optional `effectItems` hook returning nonempty rigid pieces and no `silhouette` hook, as the beads painter in `effectSources.test.ts` does. Use its node as the first dependency of a `textAlong` node created through `pathEffectNode`. The reader returns null before consulting the items, so the effect draws nothing even though the painter supplies exactly the pieces it needs and the second dependency supplies a usable path.
- evidence: read
- severity: low
- fix: packages/core/src/core/scene/pathEffects/source.ts, packages/core/src/core/scene/pathEffects/effects.ts
- size: design
- cause: whole-outline requirement on an item-only read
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
