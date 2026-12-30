## A gradient handle drifts when the canvas view changes during its drag
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:170 (DragPoint)
- scenario: Drag a linear endpoint in SceneGradientHandles and pan the canvas view by 20 pixels without moving the overlay itself. Release at a new pointer position. The live inverse view maps the point back correctly, but the drag still derives the handle position from its old projected origin plus the pointer delta. In particular, it cannot undo the pan-induced local displacement simply by returning the pointer to its starting position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: design
- cause: press-time screen anchor combined with a live inverse view
- confidence: likely

## An implicit stop can borrow the position of a different stop
- where: packages/ui/src/components/GradientEditor/useStopSelection.ts:9 (stopOffsets)
- scenario: Use the implicit-offset convention exercised by packages/svg/src/paint/gradients.ramp.test.ts with stored offsets 0, NaN, 0.8, 0.1. The ramp places the second stop at 0.4 and sorts the result to 0, 0.1, 0.4, 0.8. The editor reads the sorted slot at index 1, so the second stop's handle and position field show 10% instead of 40%.
- evidence: read
- severity: low
- fix: packages/paint/src/ramp.ts
- size: function
- cause: indexing a sorted result by the original stop index
- confidence: sure

## Normalizing every stop color discards insertion focus and selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:39 (correspondingStops)
- scenario: A controlled consumer stores all colors as lowercase six-digit hex for an opaque gradient. Start with uppercase six-digit stops and commit an insertion. The consumer lowercases the existing stops and converts the new eight-digit color to six digits. All offsets still match, but the color-equality requirement discards the correspondence, so the editor never selects or focuses the inserted stop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mandatory verbatim color match after offset matching
- confidence: sure

## Adding a stop can restore a value the caller already normalized
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:80 (GradientStops)
- scenario: A PaintInput caller accepts typed positions rounded to the nearest 5% and returns the applied paint, as PaintInputProps allows. Type 23% and press bare track to add a stop. The track press commits the field before insertion, but the insertion uses the proposed 23% in its stop list and samples its new color from that ramp. The final edit should preserve and sample from the caller's applied 25% ramp.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: insertion captures the proposed paint before the callback can return the applied paint
- confidence: sure

## A pending focus request can land on a different paint owner
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:96 (GradientStops)
- scenario: Request a stop insertion that the controlled caller declines or queues. Reuse the editor for another owner with the same original stop count, then let that owner receive a gradient with the expected new count and common colors, such as two copies of the same preset. The old pending request can select and focus a stop on the new owner and call its selection callback. Changing owner should discard the previous owner's focus request.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: pending focus state has no owner identity
- confidence: sure

## The Add stop button cannot repair a one-stop gradient
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:172 (GradientStops)
- scenario: Open a single-stop linear gradient, like the one-stop ramps in packages/paint/src/frozenRamps.fixture.ts. Pressing bare track can add its second stop, but the explicit Add stop button is disabled, denying keyboard users the same operation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: midpoint insertion requires a neighbor without a fallback position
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
packages/ui/src/components/GradientEditor/blendSpaces.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/stopColors.ts
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 6 findings, files read: 20 -->
