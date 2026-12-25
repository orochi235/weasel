## A stale pose hold suppresses the commit callback after switching scenes
- where: packages/core/src/domains/poseRun/usePoseRun.ts:117 (release), packages/core/src/domains/poseRun/usePoseRun.ts:123 (commit)
- scenario: Run a frame in scene A, cancel, replace the scene prop with B, then start and stop before the first frame. The dropped A hold still triggers the scene-mismatch return, skipping B's commitWith(false) and onCommit(0). The same start and stop on a freshly mounted hook invokes both callbacks.
- evidence: read
- severity: low
- size: line
- cause: released hold retained across runs
- confidence: sure

## A viewport can pass data of the wrong type to its source layers
- where: packages/core/src/domains/viewports/viewportLayer.ts:114 (createViewportLayer)
- scenario: Create a viewport with explicit outer data type { title: string } and a source layer taking { points: Point[] }, omitting the optional data mapper. The layer can call data.points.map and throw because it receives the outer object. The options type should require a mapper for incompatible data types.
- evidence: read
- severity: medium
- size: design
- cause: optional mapper with independently typed source data
- confidence: sure

## Replacing a viewport's thunked source leaves redraw listeners on the old stack
- where: packages/core/src/domains/viewports/viewportLayer.ts:123 (createViewportLayer)
- scenario: Subscribe a mounted viewport whose source thunk returns stack A, then switch the thunk to stack B and repaint. Drawing reads B, but subscribeToSources evaluated the thunk only at subscription time. A change emitted by B leaves the viewport stale while A's events still request redraws.
- evidence: read
- severity: medium
- size: design
- cause: draw and subscription capture the source stack at different times
- confidence: sure

## An off-frame marker is classified by its full projected area
- where: packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)
- scenario: In a 100 by 100 target, a marker projects to x=-180 through 20 and y=0 through 100. It covers 20 percent of the visible frame, but the area check uses 200 percent and refuses an interior press at (10, 50). The documented three-quarters threshold is based on how much of the frame it covers.
- evidence: read
- severity: medium
- size: function
- cause: coverage calculated without clipping to the frame
- confidence: sure

## A marker keeps listening to its previous external aim source
- where: packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)
- scenario: Change a mounted ViewMarker's source from external source A to B while retaining its id and target. ViewMarker only re-registers on id or target changes. The prop update redraws the outline from B, but B's later aim notifications do not repaint it and A remains subscribed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ViewMarker.tsx
- size: line
- cause: source identity missing from marker registration dependencies
- confidence: sure

## A relative presentation step can repeatedly select the same slide
- where: packages/core/src/domains/presentation/presentationStep.ts:61 (pageShown)
- scenario: Present a run of adjacent landscape pages with fit.zoom set to keep, at a zoom where the viewport centered on the second page still contains the entire first page. The first and second pages have equal overlap, so pageInView resolves to the first in page order. After stepping from the first to the second, the next press selects the second again. The same ambiguity can occur while a glide targets the fitted second page.
- evidence: read
- severity: medium
- size: design
- cause: the explicitly selected page is inferred from viewport overlap
- confidence: sure

## Step action parameters allow competing destinations
- where: packages/core/src/domains/presentation/presentationContribution.ts:46 (requestOf)
- scenario: An action caller supplies both by: 1 and end: 'last', which the present.step parameter schema accepts. The end branch silently discards the relative step even though the action declares one variant per request. The schema should reject competing destinations.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/actionParamSchema.ts
- size: design
- cause: independent optional fields represent mutually exclusive requests
- confidence: sure

## Canceling from a pose producer can publish a frame after cancellation
- where: packages/core/src/domains/poseRun/usePoseRun.ts:158 (tick)
- scenario: A step callback checks its application state, calls the run's cancel control, then returns its poses. Cancel drops the hold and clears previews, but stepOrElse repopulates them and tick publishes them through the same hold. The next frame exits because running is false, leaving the canceled preview visible. If the returned frame is done, tick can also commit it.
- evidence: read
- severity: medium
- size: function
- cause: run validity is checked only before calling the producer
- confidence: sure

## Taking a hidden source can delete a descendant explicitly marked to keep
- where: packages/core/src/domains/pathEffects/hiddenSources.ts:50 (hiddenSourcesTakenWith)
- scenario: Delete an effect that hid a source with children, and supply a child id in keep. The source root passes the keep test, and its child passes the within test. The helper returns the source, so removing it removes the protected child as well. The documented keep set should protect the child from this extra removal.
- evidence: read
- severity: low
- size: line
- cause: keep checked against candidate roots only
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

<!-- done: 9 findings, files read: 18 -->
