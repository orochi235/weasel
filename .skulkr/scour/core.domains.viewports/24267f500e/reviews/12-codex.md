## Delete can strand hidden group sources that would be safe to remove together
- where: packages/core/src/domains/pathEffects/hiddenSources.ts:52 (hiddenSourcesTakenWith)
- scenario: A hide-sources effect references two ordinary groups. Each group contains a node that depends on the other group, for example a derived connector inside each group anchored to the opposite group. Deleting the effect leaves both groups hidden. Each candidate's removal closure contains a dependent in the other group, so neither candidate is ever added to going. Removing both groups would leave no surviving reader of either one.
- evidence: read
- severity: low
- size: function
- cause: testing mutually dependent removal candidates one at a time
- confidence: likely

## A producer can publish a pose over a hold acquired during its step
- where: packages/core/src/domains/poseRun/usePoseRun.ts:189 (usePoseRun)
- scenario: A typed step callback or its lazy poses iterator publishes a pose through another scene hold before yielding that same node's layout pose. The pinned snapshot was taken before the callback. On the first frame that the run drives this node, hold.set adds the run's pose above the other hold. The run shows its own pose for a frame even though the other hold owns it. Rechecking ownership after the producer finishes would leave the other pose visible.
- evidence: read
- severity: low
- size: function
- cause: stale ownership snapshot across producer callbacks
- confidence: sure

## Presentation next can get stuck on two pages with the same camera fit
- where: packages/core/src/domains/presentation/presentationStep.ts:71 (pageShown)
- scenario: A host supplies three placed pages through the documented pages callback. The first two have different IDs and concentric bounds of different sizes, and fit.zoom is 'keep'. Their fits are identical. After Next fits the second page, another Next identifies the first page again and repeatedly requests the second. It should advance to the third after landing on the second.
- evidence: read
- severity: medium
- size: design
- cause: camera coordinates used as the sole navigation identity
- confidence: sure

## Presentation consumes navigation keys on a controlled canvas with no view writer
- where: packages/core/src/domains/presentation/presentationContribution.ts:72 (presentationAction)
- scenario: Mount a measured SceneCanvas with two pages and a fixed view prop without onViewChange. A Next request has a valid fit so the action claims the arrow key and calls onPage, but the controlled camera drops the write. The key should fall through when the camera cannot move, and onPage should not report arrival.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/engineDeps.ts, packages/core/src/canvas/deps/view.ts
- size: design
- cause: applicability checks the fit without checking camera writability
- confidence: sure

## Entered-group scope stays at the same version when a node changes scope
- where: packages/core/src/domains/selection/enteredGroupScope.ts:40 (createEnteredGroupScope)
- scenario: Enter G, then reparent a sibling into G through the scene. Its alpha and pointer interactivity change immediately when queried, but the entered ID stays G, so a consumer using the documented NodeScope subscription or version never learns that its cached scope answer expired.
- evidence: read
- severity: medium
- size: design
- cause: invalidation watches the entered ID and omits tree changes
- confidence: sure

## Boolean operand outlines ignore preview visibility
- where: packages/core/src/domains/selection/enteredOperands.ts:29 (enteredOperandOutlines)
- scenario: Enter a boolean group and publish a gesture preview that hides one of its visible operands through scene.overrides, as publishPreviews does. The boolean derivation reads the override and omits that operand, while the entered-group layer redraws its outline because it checks scene.get(child).hidden. The outline should follow the same shown flag as the derived result.
- evidence: read
- severity: medium
- size: line
- cause: visibility taken from the stored node instead of the effective dependency
- confidence: sure

## Operand outlines extend outside clips on the consuming node and its ancestors
- where: packages/core/src/domains/selection/enteredOperands.ts:42 (enteredOperandOutlines)
- scenario: Put a boolean group inside a clipped page or frame so an operand extends past the clip, then enter the boolean group. The result is clipped in the scene layer, but the screen-space entered-group layer draws the operand past the clip. The outline walk starts at the consuming node with no inherited clip and never reads that node's own clip.
- evidence: read
- severity: medium
- size: function
- cause: outline traversal starts with an empty clip stack
- confidence: sure

## Switching a marker's source mid-drag writes the previous source's camera into the replacement
- where: packages/core/src/domains/viewports/viewMarker.ts:170 (grabViewMarker)
- scenario: Press a marker for view A, then change its source to view B while keeping its ID and target. If A shows a 100-unit-wide rect at x=0 and B shows a 400-unit-wide rect at x=500, the next 10-unit move sends B a 100-unit-wide rect at x=10. The live writer is B's, but the aim is still built from A. A live source switch should preserve B's own camera framing when panning it.
- evidence: read
- severity: medium
- size: function
- cause: writer changes independently of the captured aim
- confidence: sure

## Releasing a marker drag can leave it short of the release point
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:45 (createViewMarkerDragAction)
- scenario: Drag a marker to one point and release at a farther point before another pointermove is delivered. The dispatcher supplies the pointerup coordinates to onEnd, but this action only writes on onMove. The source stays at the last move instead of reaching the release position.
- evidence: read
- severity: low
- size: function
- cause: final pointer position has no release handler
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

<!-- done: 9 findings, files read: 19 -->
