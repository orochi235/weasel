## Canceling a pose run from its producer still publishes the frame
- where: packages/core/src/domains/poseRun/usePoseRun.ts:158 (tick)
- scenario: A producer calls the run's cancel control after detecting that its layout inputs were withdrawn and returns a frame. Cancel drops the hold, but tick then publishes the returned poses again. If done is true, it even commits them. Cancellation should leave no overrides or committed poses.
- evidence: read
- severity: medium
- size: function
- cause: tick continues after a reentrant cancellation
- confidence: sure

## Deleting an effect can also delete a descendant explicitly marked to keep
- where: packages/core/src/domains/pathEffects/hiddenSources.ts:50 (hiddenSourcesTakenWith)
- scenario: A hidden source is a group, and the keep set names a child of that group. The source root passes the keep check and its removal closure passes the ancestry check. Removing the returned group then deletes the kept child.
- evidence: read
- severity: medium
- size: line
- cause: keep is checked against the source root alone
- confidence: sure

## The presentation step action accepts conflicting destinations
- where: packages/core/src/domains/presentation/presentationContribution.ts:44 (requestOf)
- scenario: A typed command supplies both by: 1 and end: 'last'. The step action claims one variant per invocation, but its parameter schema accepts both and requestOf silently jumps to the last slide.
- evidence: read
- severity: low
- fix: packages/core/src/interactions/actions/actionParamSchema.ts
- size: design
- cause: variant fields are independently optional
- confidence: sure

## A mostly offscreen marker loses its interior hit area
- where: packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)
- scenario: In a 100 by 100 frame, an outline spanning x=-800 to 100 and y=20 to 70 covers only half the frame. A press at (50, 45) should grab it. The area test counts the offscreen part and rejects that interior press.
- evidence: read
- severity: medium
- size: function
- cause: coverage uses unclipped polygon area
- confidence: sure

## Swapping an aim source leaves marker redraws subscribed to the previous source
- where: packages/core/src/domains/viewports/viewMarker.ts:62 (createViewMarkerLayer)
- scenario: A mounted ViewMarker switches from subscribed source A to subscribed source B with the same id and target. The props update redraws once using B, but subsequent B notifications leave the outline stale. A keeps the redraw listener until layer teardown.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ViewMarker.tsx
- size: line
- cause: source changes do not replace the registered layer
- confidence: sure

## A viewport can supply outer data to a layer typed for unrelated data
- where: packages/core/src/domains/viewports/viewportLayer.ts:44 (CreateViewportLayerOptions)
- scenario: Instantiate createViewportLayer<{ n: number }, string> with a source layer that uppercases its input and omit data. This typechecks, then rendering calls toUpperCase on the outer object and throws. A viewport with distinct data types should require the adapter.
- evidence: read
- severity: medium
- size: design
- cause: an optional mapper is backed by an unconditional cast
- confidence: sure

## A presentation can repeatedly step to the page it is already gliding toward
- where: packages/core/src/domains/presentation/presentationStep.ts:64 (pageShown)
- scenario: Put a 100 by 100 page immediately to the right of a 500 by 500 page, followed by a third page. Fit the small page in a wide viewport, such as 1600 by 400. The fit extends sideways and can overlap more area of the large page than of the small page. A second Next during the glide identifies the large page from the destination camera and requests the small page again instead of advancing to the third.
- evidence: read
- severity: medium
- size: design
- cause: the animation destination loses the requested page identity
- confidence: sure

## An exact aim fit is oversized for a subpixel frame
- where: packages/core/src/domains/viewports/aim.ts:115 (viewForAim)
- scenario: During a pane collapse, a CSS frame can be 0.5 px wide while still having positive height. An exact fit of a 100-unit-wide aim asks fitViewToBounds to use the frame width, but that helper floors the available width to 1 px. The resulting camera shows 50 world units across that frame instead of the requested 100.
- evidence: read
- severity: low
- size: function
- cause: exact fitting inherits the padded fit's one-pixel minimum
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

<!-- done: 8 findings, files read: 18 -->
