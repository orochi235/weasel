## A rotated zero-radius gradient cannot be opened with the radius handle's arrow keys
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:150 (renderForKind)
- scenario: A zero-length linear gradient converted to radial by withGradientKind has radius zero. With the artwork rotated 90 degrees, the center and edge coincide, so unit(center, edge) falls back to screen +x. All four arrow keys move the candidate along screen x, which is local y, so place falls back to the one-pixel minimum regardless of which direction was requested. In particular, Left or Down increases the radius from zero, just like Right or Up. The keyboard axis should be the projected local +x direction even when the current radius is zero, with the same increase/decrease semantics as for other radii.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyboard direction derived from the collapsed radius arm
- confidence: sure

## Overlapping endpoints make the start handle unreachable by pointer
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:112 (renderForKind)
- scenario: Zoom out until a short linear gradient projects to a single point, or load a linear gradient with identical endpoints. The end circle is drawn after the start circle at the same point and gets every hit, so the user cannot move the start independently with the pointer. The one-pixel constraint only runs after a drag starts and does not make coincident handles individually targetable.
- evidence: read
- severity: low
- fix:
- size: design
- cause: identical hit areas with fixed stacking order
- confidence: sure

## A position field commits while the opacity handle is held
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:180 (GradientStops)
- scenario: Press and hold the opacity thumb without moving it, then use another pointer to edit the selected stop's position and press Enter. The press is marked by pressedRangeIn but has not opened a parent color edit yet, so the direct offset step commits. The gradient's other edit entry points check the press and should refuse under the same conditions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: position step bypasses press ownership
- confidence: sure

## The remove button loses focus when its selected stop changes index
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:182 (GradientStops)
- scenario: In a gradient with four stops stored in ascending offset order, keyboard-activate Remove on the last stop. Three stops remain, so the refocus flag is false. Selection moves from index 3 to index 2 and the keyed StopEditor remounts, taking the focused button out of the DOM. Focus should land on the new selected handle or a surviving remove button.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus recovery checks the minimum count but misses the keyed remount
- confidence: sure

## A refused stop removal can arm focus for a later unrelated commit
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:161 (GradientStops)
- scenario: While editing opacity, right-click a stop in a gradient with three or more stops. Slider invokes onRemoveThumb, which arms a focus and selection request even though the parent track edit is refused. There is no parent cancellation from the refused nested edit to drop the request. The next gradient commit is then recorded against this stale request. If its applied list has the expected shorter count, for example because the caller independently removed a stop in that render, selection can land using the rejected removal's index. A refused action should leave no pending selection.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: selection requested before track edit acceptance
- confidence: sure

## Held-off geometry handles still swallow canvas presses
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:129 (DragPoint)
- scenario: Render a disabled gradient overlay without a disabled reason over a working canvas. Pointer-down on a handle hits the circle because its CSS always opts into hit testing. The handler prevents the default before checking whether an edit can begin, so the dead handle intercepts a press over live artwork. The unreachable overlay should pass the press through.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.module.css
- size: function
- cause: unconditional handle hit testing and default prevention
- confidence: sure

## A stop drag can restore an old offset into a replacement gradient kind
- where: packages/ui/src/components/GradientEditor/stopParts.ts:13 (stopPart)
- scenario: Drag a stop in a linear gradient, then undo or change the paint externally to a radial gradient with the same number of stops and a different offset at that index. The editor keeps GradientStops mounted and the open part still resolves on the replacement paint. Escape can write the original linear stop's offset into the radial gradient. The original edit should end when its target kind is replaced.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: edit target validity checks count and index only
- confidence: sure

## A delayed accepted add can leave the old stop selected after a cloned render
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: A controlled caller queues a track insertion for later and meanwhile renders an equal copy of the old stops, for example while rebuilding its inspector props from document state. The first copy differs from commit.from by reference and has the old count, so the hook drops the request. When the actual committed stops arrive, the new handle never takes focus or selection. An unchanged stop list should keep the delayed landing pending even when its array identity changes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reference equality used to detect unchanged stop content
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
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 8 findings, files read: 18 -->
