## Canceling from a pose producer can leave a frozen preview behind
- where: packages/core/src/domains/poseRun/usePoseRun.ts:157 (tick)
- scenario: A step callback calls the run's cancel method when its layout loses its target and returns a frame. Cancel drops the hold, but the same tick then publishes the returned poses and requests another frame. The next tick sees the run stopped and returns, leaving those overrides visible. A canceled run should discard that frame.
- evidence: read
- severity: medium
- size: function
- cause: frame publication proceeds after reentrant cancellation
- confidence: sure

## Presentation can repeatedly advance to the same page
- where: packages/core/src/domains/presentation/presentationStep.ts:59 (pageShown)
- scenario: Place a 100×400 page between two 600×400 pages with 20 world units between them in a horizontal run, and present in a 1000×400 viewport. Fitting the narrow page shows the whole page plus more area from each neighbor than from the page itself. If the preceding page wins the overlap tie, every Next press after arriving at the narrow page advances back to that same narrow page. A press following a successful fit should advance from the page fitted.
- evidence: read
- severity: medium
- size: design
- cause: navigation infers the fitted page from overlap
- confidence: sure

## A zero-area page claims presentation keys without moving the camera
- where: packages/core/src/domains/presentation/presentationContribution.ts:73 (presentationAction)
- scenario: A scene page run begins with a 0×0 page, which page validation permits. Home finds that page and enables the action, but the fit rejects it and leaves the camera unchanged. The key should fall through when the action cannot perform the step.
- evidence: read
- severity: low
- fix: packages/core/src/domains/presentation/presentationContribution.ts, packages/core/src/domains/presentation/presentationStep.ts
- size: function
- cause: eligibility checks page lookup without checking fit
- confidence: sure

## Entered operand outlines can show geometry clipped out of the boolean input
- where: packages/core/src/domains/selection/enteredOperands.ts:26 (enteredOperandOutlines)
- scenario: Enter a boolean group with a clipped ordinary group as one operand. Place a rectangle across the clip edge within that operand. The boolean derivation cuts the group operand to its clip, but the overlay skips the group and outlines the entire rectangle, including the part that contributes nothing. Operand outlines should respect the group's clip.
- evidence: read
- severity: medium
- size: function
- cause: descendant outline walk discards group clips
- confidence: sure

## Read-only CanvasViews still offer marker drag targets
- where: packages/core/src/domains/viewports/viewMarker.ts:113 (grabViewMarker)
- scenario: Give a CanvasView a controlled view and omit onViewChange, then draw its marker in a different view. Pressing on the marker returns a grab and starts the drag action, but useViewAim rejects every setAim write. That press should fall through because the source has no writer.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewMarker.ts, packages/core/src/canvas/viewRegistry.tsx, packages/core/src/canvas/useViewAim.ts
- size: design
- cause: named source treated as writable without checking capabilities
- confidence: sure

## Replacing a marker's external source leaves its redraw listener on the old source
- where: packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)
- scenario: Keep the same ViewMarker id and target while switching its source between two external stores with stable subscriptions. The prop update redraws once using the new aim, then notifications from the new store leave the outline stale until another canvas redraw. The old store retains the listener until the layer is resubscribed or removed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ViewMarker.tsx
- size: line
- cause: source changes do not refresh the layer subscription
- confidence: sure

## Off-frame marker area can make its visible interior undraggable
- where: packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)
- scenario: In a 100×100 frame the marker spans x=-100 to 30 and y=0 to 100. It covers only 30% of the frame, but its full polygon area exceeds 75% of the frame, so an interior press at (15,50) misses. The documented threshold is how much of the frame the marker covers.
- evidence: read
- severity: medium
- size: function
- cause: coverage uses unclipped polygon area
- confidence: sure

## Viewport accepts incompatible source data types without a mapper
- where: packages/core/src/domains/viewports/viewportLayer.ts:114 (createViewportLayer)
- scenario: A caller builds createViewportLayer<Outer, Inner> with a source layer whose draw reads an Inner-only nested property and omits data. This typechecks, but the layer receives an Outer and throws when reading the nested property. The options should require a mapper when outer data cannot be passed to the source layers.
- evidence: read
- severity: medium
- size: design
- cause: optional data mapper with independently selectable source type
- confidence: sure

## A thunked viewport stack draws replacement layers without subscribing to them
- where: packages/core/src/domains/viewports/viewportLayer.ts:123 (createViewportLayer)
- scenario: A raw viewport uses a source thunk that switches between two subscribed layers. After a redraw the second layer is visible, but only changes from the original layer schedule a redraw until the viewport is resubscribed. Changes from the visible layer should repaint it.
- evidence: read
- severity: medium
- size: design
- cause: draw reads live sources while subscription takes a snapshot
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
