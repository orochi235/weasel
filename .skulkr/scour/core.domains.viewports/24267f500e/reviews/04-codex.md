## Presentation claims navigation keys for pages it cannot show
- where: packages/core/src/domains/presentation/presentationContribution.ts:73 (presentationAction.enabled)
- scenario: Home targets a first page with width and height both zero, a size accepted by page validation. The action claims Home because stepTarget finds the page, but stepPresentation rejects its fit and does nothing. The binding should fall through when its target cannot be shown.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/presentation/presentationStep.ts
- size: function
- cause: eligibility checks page existence without checking the fit
- confidence: sure

## Taking a hidden source can also delete a descendant explicitly kept by the caller
- where: packages/core/src/domains/pathEffects/hiddenSources.ts:50 (hiddenSourcesTakenWith)
- scenario: Delete an effect whose hidden source is a group containing an id in keep. The source itself passes keep.has, then its descendant passes within, so the returned group deletion takes that protected id with it. The keep set should protect the descendant from the additional cascade.
- evidence: read
- severity: low
- size: line
- cause: keep is checked only at the candidate root
- confidence: sure

## Replacing a mounted marker's aim source leaves redraws subscribed to the old source
- where: packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)
- scenario: Change a ViewMarker's source from one subscribable AimSource to another while its id and target stay fixed. ViewMarker keeps the registration, so drawing reads the new source but its notifications do not repaint the canvas. The old source still triggers redraws until the layer is resubscribed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ViewMarker.tsx
- size: line
- cause: source identity is absent from the registration dependencies
- confidence: sure

## An offscreen marker loses its interior hit region even when little of the frame is covered
- where: packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)
- scenario: In a 100 by 100 minimap, pan a 190 by 100 marker until it spans x = -160 to 30. It covers 30% of the frame, but its full polygon area disqualifies interior grabs. At (15, 50) the marker is drawn around the point and the press falls through despite the coverage rule.
- evidence: read
- severity: medium
- size: function
- cause: coverage uses the unclipped polygon area
- confidence: sure

## Canceling a pose run from its producer can still publish and commit the returned frame
- where: packages/core/src/domains/poseRun/usePoseRun.ts:158 (usePoseRun.tick)
- scenario: A step callback detects a canceled layout and calls the run's cancel method before returning its last calculated poses with done true. Cancel drops the prior preview, then tick publishes and commits the returned poses anyway. An unfinished result also republishes an override that remains after the next tick exits.
- evidence: read
- severity: medium
- size: function
- cause: tick continues after a producer stops the run
- confidence: sure

## A pose run temporarily moves locked nodes and snaps them back on commit
- where: packages/core/src/domains/poseRun/usePoseRun.ts:160 (usePoseRun.tick)
- scenario: Lock a driven node during a live layout while the producer still returns its calculated pose. The node and its dependent edges keep moving through the override, then the node snaps back when commit skips the locked id. Preview and commit should apply the same lock rule.
- evidence: read
- severity: medium
- size: function
- cause: lock filtering is applied only at commit
- confidence: sure

## A distinct viewport source data type can be declared without a converter
- where: packages/core/src/domains/viewports/viewportLayer.ts:112 (createViewportLayer)
- scenario: A caller supplies a layer of RenderLayer<{ label: string }> to createViewportLayer<number, { label: string }> and omits the optional data callback. The inner draw receives the outer number, so code using data.label.length throws. The options should require a converter when outer data cannot be passed directly to the source layers.
- evidence: read
- severity: medium
- size: design
- cause: generic default is treated as a type constraint
- confidence: sure

## Exact aim fitting and marker outlines disagree for a framed rectangle
- where: packages/core/src/domains/viewports/aim.ts:67 (rectAim.outlineIn)
- scenario: Pass a 100 by 50 rectangle with a quarter-turn rotation as an AimRect. AimRect extends Bounds, which accepts the rotation. viewForAim fits the transformed 50 by 100 box through fitViewToBounds, while the marker projects the unturned 100 by 50 corners. The camera and marker should share a rectangle interpretation.
- evidence: read
- severity: medium
- size: design
- cause: AimRect admits frame fields only the camera honors
- confidence: sure

## Repeated next-page requests can keep targeting the same slide
- where: packages/core/src/domains/presentation/presentationStep.ts:62 (pageShown)
- scenario: Use a 400 by 100 viewport and three pages in order. Place the second page at (0, 0) with size 10 by 10, the first at (-120, -50) with size 100 by 100, and the third farther right. Fitting the second page at the default 16px padding puts roughly x = -24.4 to 34.4 and y = -2.4 to 12.4 in view. The first page can dominate the fit if its right edge is moved from -20 to -5, leaving the pages disjoint. A second Next press during the glide infers the first page from the target's overlap and requests the second again instead of the third.
- evidence: read
- severity: medium
- size: design
- cause: a navigation destination is inferred solely from its camera rectangle
- confidence: sure

## Invoking the marker drag with a different affordance payload throws on movement
- where: packages/core/src/domains/viewports/viewMarkerDrag.ts:36 (createViewMarkerDragAction)
- scenario: A host binds the registered action to a drag with its own affordance and a payload such as { handle: 'center' }. The action accepts the payload as a marker grab and later calls its nonexistent moveTo method. It should decline presses without a marker grab.
- evidence: read
- severity: low
- size: function
- cause: unchecked affordance payload cast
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

<!-- done: 10 findings, files read: 18 -->
