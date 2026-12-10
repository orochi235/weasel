## A delayed drag-off removal loses its selection and focus handoff
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:96 (GradientStops)
- scenario: Use an onChange-only editor with four stops and apply changes asynchronously. Focus and drag the second stop off the rail. At release, the focus request records the live draft as its source, then onChange clears that draft. The layout effect sees the original four-stop list and discards the request before the three-stop commit arrives. Focus stays on the reused index, which now edits the following stop instead of the preceding stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: focus settlement treats draft teardown as a caller update
- confidence: sure

## An unrelated synchronous list replacement can satisfy an insertion focus request
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: An editor on a selected set of objects requests a stop addition. The caller declines the edit and synchronously refreshes from another paint on the same selection with one more stop. The length-only fast path selects and focuses that paint's last stop and reports it to the caller, although the requested stop was never inserted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: synchronous acceptance inferred from count alone
- confidence: sure

## A stop drag can put a removed stop back
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:183 (GradientStops)
- scenario: With four stops, drag a stop with touch and use a second touch to tap Remove, or hold a mouse drag and keyboard-activate Remove. The remove button can commit the deletion while the drag is active. Releasing the drag then commits the slider's press-time buffer, which still contains the removed stop. Delete on the track already guards against this sequence.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: removal guard only covers the track's Delete handler
- confidence: sure

## An ongoing opacity edit can write to a different stop after selection changes
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:178 (GradientStops)
- scenario: With live preview echoed into value, start dragging the first stop's opacity, then have a shared selectedStop change to the second stop during the drag. The same ColorField instance stays mounted and the range uses the latest callbacks. The next move or release writes to the second stop, and Escape writes the first stop's starting alpha to the second while leaving the first preview in place. The original stop should own the edit through release or cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/StopEditor.tsx
- size: design
- cause: color gesture follows current selection instead of its starting target
- confidence: sure

## A registered gradient editor can commit changes from a read-only panel
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:142 (GradientEditor)
- scenario: Register a gradient kind whose Editor uses a native input and calls its supplied onChange. Set readOnly on GradientEditor. The context affects kit controls that consume it, but the native input still runs and can commit changes through the unguarded callback.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: read-only enforcement depends on a registered editor consuming kit context
- confidence: sure

## Overlapping handle drags can discard the first handle's edit
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:94 (renderForKind)
- scenario: Give GradientHandles an onInput that updates a separate preview layer and an onChange that applies the final paint. Move both linear endpoints with two touches, then release the start and the end. Each endpoint builds a whole gradient from the unchanged value prop, and the final commit carries only the end move, losing the start move from the shared edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: design
- cause: overlapping gestures replace the whole paint from independent snapshots
- confidence: sure

## Changing gradient kind during a drag gives the old gesture a new target
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:88 (renderForKind)
- scenario: Start dragging the second handle on a linear gradient, then replace value with a conic gradient via the surrounding editor while that pointer is down. The second DragPoint survives at the same React position, and the drag invokes its latest callback with a grab offset from the linear endpoint. Release changes the conic angle using that stale pointer geometry. The old gesture should end when its target disappears.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: drag identity persists across geometry kinds
- confidence: sure

## The radius floor depends on horizontal screen scale rather than radial direction
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:103 (renderForKind)
- scenario: An isotropic local gradient is displayed through an affine screen transform mapping local (x, y) to screen (y, 10x). Drag the radius handle to the center. The inverse of a horizontal pixel has local length 1, so the floor leaves the handle 10 screen pixels from the center even though the stated one-pixel floor is 0.1 local units in the handle's direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed horizontal inverse sample for a directional distance
- confidence: sure

## A conic handle dropped on its center resets its angle to zero
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:150 (renderForKind)
- scenario: For a conic gradient at 90 degrees, drag the angle handle straight along its arm to the center and release. The direction stays at 90 degrees until the last point, where atan2(0, 0) yields zero and the arm jumps sideways. The coincident point has no angle to apply.
- evidence: read
- severity: low
- fix:
- size: line
- cause: undefined direction treated as a real zero angle
- confidence: sure

## Touch panning can cancel a handle drag on a scrollable host
- where: packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (DragPoint handle styling)
- scenario: Place the standalone SVG overlay in a scrollable panel with its default touch behavior. A finger drag along the panel's scroll direction can start native scrolling and deliver pointercancel, undoing the handle's preview. The handle needs to reserve the touch gesture while the rest of the overlay passes touches through.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: no touch-action constraint on the handle surface
- confidence: likely

## Canceling an opacity drag can change the saved stop color string
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:178 (GradientStops)
- scenario: Start with a stop colored `red` or `rgb(255 0 0)` and echo onInput into state. Scrub its opacity and press Escape. ColorField restores the alpha using its normalized hex RGB, and GradientStops patches that string into the stop. The canceled preview leaves the caller with a different paint value than the one the edit began from.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation restores a normalized child value instead of the starting paint
- confidence: sure

## Stop removal loses track focus inside a shadow root or portaled iframe
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:118 (removed)
- scenario: Mount the editor in a shadow root, focus the last handle, and right-click it to remove it. The outer document's active element is the shadow host, so the track misses that one of its handles has focus. The focused handle disappears without focus moving to the previous stop. The same lookup misses a handle in an iframe when the editor is portaled from another document.
- evidence: read
- severity: low
- fix:
- size: line
- cause: focus lookup uses the global document instead of the track's root
- confidence: sure

## A delayed insertion can take focus back after the user tabs away
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:98 (GradientStops)
- scenario: Apply a requested stop addition after server acknowledgment. Before the update arrives, tab to another field and start typing. The pending request still focuses the new gradient handle when the update renders and interrupts the other edit. The inserted stop can be selected without moving focus after the user has left the track.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: pending focus request does not track later user focus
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

<!-- done: 13 findings, files read: 14 -->
