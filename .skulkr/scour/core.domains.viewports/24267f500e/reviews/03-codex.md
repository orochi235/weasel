## A kept descendant can be removed with a hidden source group
- where: packages/core/src/domains/pathEffects/hiddenSources.ts:47 (hiddenSourcesTakenWith)
- scenario: Removing an effect whose hidden source is a group, with a member of that group named in keep, still takes the entire group. The keep check only sees the source root, so the member is removed along with it despite the documented keep behavior.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/pathEffects/hiddenSources.ts
- size: line
- cause: keep is checked before expanding the removal closure
- confidence: sure

## Canceling a pose run from its producer can publish abandoned poses
- where: packages/core/src/domains/poseRun/usePoseRun.ts:158 (tick)
- scenario: A producer detects that its layout is obsolete and calls the run's cancel control during step, then returns its frame. Cancel drops the hold, but tick immediately publishes that frame through the reusable hold. The abandoned overrides remain visible even though isRunning returns false. A done frame can also commit after cancellation.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/poseRun/usePoseRun.ts
- size: function
- cause: frame publication continues after synchronous cancellation
- confidence: sure

## A fitted page can trap repeated Next Page commands
- where: packages/core/src/domains/presentation/presentationStep.ts:62 (pageShown)
- scenario: Put a 100 by 500 portrait page after a 500 by 500 page, side by side, and present in a wide canvas. Fitting the portrait page leaves enough horizontal space for more of the preceding page to be visible than the entire portrait page. Next then identifies the preceding page as current and fits the portrait page again, even if a third page exists. This also happens during the glide because the target is classified by the same overlap rule.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/presentation/presentationStep.ts
- size: design
- cause: the fitted camera is used as a proxy for the requested page identity
- confidence: sure

## A go command can claim input for a page it cannot fit
- where: packages/core/src/domains/presentation/presentationContribution.ts:73 (presentationAction)
- scenario: A custom pages callback includes a page whose width and height are both zero while its layout is pending. A binding for present.go to that id is enabled because the page exists, but fitViewToPage returns null and the command silently does nothing instead of letting the binding fall through.
- evidence: read
- severity: low
- fix: packages/core/src/domains/presentation/presentationStep.ts
- size: function
- cause: enablement checks the page lookup without checking the fit
- confidence: sure

## A marker can lose interior dragging while visibly covering little of its frame
- where: packages/core/src/domains/viewports/viewMarker.ts:120 (grabViewMarker)
- scenario: In a 100 by 100 minimap, pan a 100 by 100 marker so its left edge is at x=80. The marker covers only the rightmost 20% of the frame, but its off-frame area counts toward the three-quarter limit, so a press at (90, 50) fails to grab its interior.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewMarker.ts
- size: function
- cause: coverage measures the full polygon instead of its intersection with the frame
- confidence: sure

## Replacing a marker's external source leaves its redraw subscription on the previous source
- where: packages/core/src/domains/viewports/viewMarker.ts:61 (createViewMarkerLayer)
- scenario: Render a root-target ViewMarker for external source A, then switch it to B while keeping id and target. The component retains the registration and requests one repaint, so B initially shows. Subsequent notifications from B do not repaint the marker, while A remains subscribed.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/ViewMarker.tsx
- size: line
- cause: source subscription is captured at registration while drawing reads live props
- confidence: sure

## Thunked viewport layers draw new sources without subscribing to their updates
- where: packages/core/src/domains/viewports/viewportLayer.ts:123 (createViewportLayer)
- scenario: Keep a viewport layer mounted and change its source thunk from an empty stack to a layer with a redraw subscription, then request a repaint to show the new layer. Its initial content draws, but later notifications from that layer are ignored because the subscription captured only the original stack.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewportLayer.ts
- size: design
- cause: live draw stack and subscription snapshot have different lifetimes
- confidence: sure

## A viewport can pass outer data to a source layer expecting a different type
- where: packages/core/src/domains/viewports/viewportLayer.ts:114 (createViewportLayer)
- scenario: A caller instantiates createViewportLayer with outer data { title: string } and a source layer expecting { rows: string[] }. The types permit omitting data, and the source's ordinary rows.map call then throws. The default type parameter only applies when no different source type is supplied.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/viewports/viewportLayer.ts
- size: design
- cause: optional mapper with independently selectable input and output types
- confidence: sure

## A pose run previews a move that it refuses to commit for locked nodes
- where: packages/core/src/domains/poseRun/usePoseRun.ts:160 (tick)
- scenario: A layout frame moves a previously unlocked node, then the user locks it while the run is active. Later frames still move its visible pose because publication filters pins only. Once the run finishes, commit skips the locked node and it snaps back to its saved position.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/poseRun/usePoseRun.ts
- size: function
- cause: publication and commit apply different eligibility checks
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
