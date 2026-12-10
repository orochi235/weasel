## A delayed removal loses its focus handoff when the parent rebuilds an unchanged stop list

- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41 (useFocusAfterCommit)
- scenario: Delete the last focused stop of a three-stop gradient in a parent that maps document data to fresh stop objects on each render and applies the edit asynchronously. If the parent renders first to mark the edit pending, the old stops arrive in a new array. The effect discards the handoff even though the old list is still displayed. When the removal arrives, the focused handle disappears without focus moving to the surviving stop, and a shared selection receives no removal notification.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: reference equality used to detect an unchanged stop list
- confidence: sure

## A declined stop edit can move selection during a later unrelated edit

- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41 (useFocusAfterCommit)
- scenario: Reject a request to delete the final stop from a three-stop ramp and retain the original array. The handoff stays armed indefinitely. Later apply the same two surviving stops through an external preset or document edit while the user is focused elsewhere. The old request moves focus back into the editor and reports a selection change even though the original deletion was declined.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: design
- cause: a pending focus handoff has no way to distinguish rejection from delay
- confidence: sure

## Removing a stop during another stop's drag lets the release bring it back

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:164 (GradientStops)
- scenario: While dragging a stop, use the context menu to remove another stop, or press the remove button using keyboard focus. The removal commits while the slider still holds the full stop list from the drag's start. The next drag preview or release restores the deleted stop. The Delete handler checks for a live drag, but the other removal paths do not.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: removal paths bypass the active drag guard
- confidence: sure

## Canceling an opacity drag can permanently change the stop color

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:178 (GradientStops)
- scenario: Echo onInput into value and scrub opacity on a stop with color #ff00007f. The opacity range starts at 50% after rounding the original alpha of 127/255. Escape sends 50% through the color field and GradientStops forwards #ff000080 before calling onCancel. The controlled gradient should get the original #ff00007f back, including its exact alpha. CSS color spellings can also be replaced by hex on this path.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/StopEditor.tsx
- size: function
- cause: cancellation reconstructs the paint from a rounded field value
- confidence: sure

## An opacity edit can migrate to another stop when selection changes mid-drag

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:176 (GradientStops)
- scenario: Start scrubbing the opacity of stop A, then change controlled selectedStop to B while the pointer is down. The same StopEditor and opacity input remain mounted, so the next move or release applies the ongoing edit to B. Escape can also write A's starting alpha onto B while leaving A previewed. The edit should stay on A or be canceled when the editor changes stops.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/StopEditor.tsx
- size: function
- cause: a reused field resolves its edit target from the current selection
- confidence: sure

## A stop drag can still commit after the editor becomes read-only

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:157 (GradientStops)
- scenario: Move a stop with the pointer down, mark the editor readOnly, then release. The slider's hold gates new presses and key events, but the document pointer session is still live and the gradient callbacks still forward its preview and commit. A hold arriving mid-edit should keep the stop from committing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/Slider/useThumbDrags.ts
- size: function
- cause: drag completion bypasses the current hold
- confidence: sure

## Overlapping handle drags can discard the first handle's move

- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:102 (useOverlayEdit)
- scenario: Supply both callbacks and collect previews without echoing them synchronously, such as a caller that throttles preview renders. Drag both ends of a linear gradient and release the start and then the end before updated props arrive. Each handle emits a full paint based on the rendered value. The last release replaces the saved result with a paint that moves only the end, losing the start even though both gestures are treated as one edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx, packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: design
- cause: overlapping edits compose against rendered props and overwrite the group result
- confidence: sure

## Changing gradient kind can repurpose a handle while its pointer is down

- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:64 (GradientHandles)
- scenario: Drag the end handle of a linear gradient, then let the caller switch the value to conic before pointerup. Both kinds render Guide followed by two unkeyed DragPoints. The second point keeps its linear drag session and grab offset but its latest callback now edits the conic angle. A release can commit a conic edit from the linear handle, and Escape can restore the old linear paint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx, packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: the drag session survives a semantic change of handle
- confidence: sure

## The radial handle's minimum radius uses the wrong screen direction

- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:103 (renderForKind)
- scenario: Use toScreen(x, y) = (-y, x / 2) and its inverse. The radius arm lies vertically and requires two local units to cover one screen pixel. Drag the radius to its center. The floor measures one horizontal screen pixel, yielding one local unit and an arm only half a pixel long. The minimum should be measured along the radius arm.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: function
- cause: the radius floor uses the horizontal screen axis
- confidence: sure

## Touch scrolling can cancel a geometry handle drag

- where: packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (.handle)
- scenario: Put the overlay in a vertically scrollable page with default touch-action, as in a standalone preview. Drag a handle vertically with a finger. The browser can claim the gesture for page scrolling and send pointercancel despite pointer capture and preventDefault on pointerdown. Direct manipulation should continue on the handle once the finger starts there.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.module.css
- size: line
- cause: handle hit targets leave native touch panning enabled
- confidence: likely

## The gradient checker fills the entire curved slider box

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:55 (stopTrack)
- scenario: Render the editor inside an Along scope that makes its slider an arc. paintGradientTrack strokes the gradient along the arc, but the separate inset-zero checker fills the entire rectangular paint layer, including the hole in the arc. The transparency pattern should follow the track.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/GradientStops.module.css
- size: function
- cause: straight-track checker formatting is also used for curved tracks
- confidence: sure

## A hard color stop at the end of the ramp becomes a visible fade

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:51 (stopTrack)
- scenario: Use red stops at 0 and 1 followed by a blue stop also at 1. Sampling the paint yields red until 1, and blue at exactly 1. The CSS track sampler omits the left-side sample at the endpoint, so it runs a red-to-blue fade from 31/32 to 1. The ramp should stay red all the way to the hard edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/paint/src/paintPreview.ts
- size: function
- cause: endpoint breaks get only one color sample
- confidence: sure

## Removing a stop in a shadow tree can leave focus on the wrong stop

- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:118 (GradientStops)
- scenario: Render four stops inside a shadow root, focus the third handle, and context-menu-remove the second. Inside the document, activeElement is the shadow host. The editor concludes the track has no focus and skips the focus handoff. The selected stop moves from index 2 to index 1, while the existing focused index-2 element now represents the old fourth stop.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: line
- cause: the focus check uses the global document instead of the track's root
- confidence: sure

## A registered editor's open portal can keep editing a disabled gradient

- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:142 (renderBody)
- scenario: A registered gradient editor opens a popover in a portal and uses a kit control there to emit changes. Set disabled on GradientEditor while the popover is open. The inert wrapper only covers DOM descendants, and the explicit disabled prop is never shared through a Disabled scope or checked by the forwarded callbacks. The portal remains actionable and can commit a gradient edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: disabled state is implemented only through DOM containment
- confidence: sure

## Files read

packages/ui/src/components/GradientEditor/GradientEditor.module.css
packages/ui/src/components/GradientEditor/GradientEditor.stories.tsx
packages/ui/src/components/GradientEditor/GradientEditor.tsx
packages/ui/src/components/GradientEditor/GradientHandles.stories.module.css
packages/ui/src/components/GradientEditor/GradientHandles.stories.tsx
packages/ui/src/components/GradientEditor/GradientHandles.tsx
packages/ui/src/components/GradientEditor/GradientStops.module.css
packages/ui/src/components/GradientEditor/GradientStops.tsx
packages/ui/src/components/GradientEditor/StopEditor.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts

<!-- done: 14 findings, files read: 14 -->
