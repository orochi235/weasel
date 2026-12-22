## Returning the conic handle to its starting direction can commit an edit
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:188 (renderForKind)
- scenario: Open an SVG conic gradient with angle 4.71238898038469 radians, which readGradients accepts directly. Drag the angle handle away, then return it to its starting point and release. atan2 represents the original direction as -π/2, so the edit compares unequal to 3π/2 and commits an undo step for the same direction. Returning to the press should restore the original value and cancel the preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: angle placement canonicalizes the branch without preserving the starting value
- confidence: sure

## The radius jumps when a drag crosses the center line away from the radius arm
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:157 (renderForKind)
- scenario: With an identity transform and center (100,100), drag the radius handle through (101,150) to (100,150). A one-pixel move changes the radius from about 50 pixels to 1 pixel. The clamp should approach its floor continuously, so crossing the line cannot collapse the circle in one frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positive side uses Euclidean distance but the center line uses zero
- confidence: sure

## A delayed deletion can steal focus after the user picks another stop
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:58 (useFocusAfterCommit)
- scenario: Delete the focused third stop in a four-stop gradient and have the owner defer applying the edit. Focus the first stop while waiting. When the owner applies the original deletion, the request still matches and focuses the second stop, overriding the newer pick. The focus listener leaves the request armed whenever the new focus remains inside the stops wrapper.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending landing ignores newer stop selection
- confidence: sure

## A same-length replacement can inherit an unrelated removal's selection and focus
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:51 (useFocusAfterCommit)
- scenario: The keyboard user deletes a stop from a four-stop gradient. The owner declines the edit and synchronously renders a different three-stop gradient in the same editor, as when applying a queued undo to the same document. The hook sees the expected count and applies the rejected deletion's landing to that unrelated set of stops.
- evidence: read
- severity: low
- fix:
- size: design
- cause: synchronous acceptance inferred from count alone
- confidence: sure

## The kind and blend-space switches skip the preview callback
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:102 (switchKind and renderBody)
- scenario: Supply both edit callbacks and click Radial or OKLab. Only onChange fires, whereas an instantaneous edit through the same editor's Delete or arrow-key path sends onInput then onChange. An owner using onInput to update its live value and onChange to record commits misses the live update for either switch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: switches call onChange directly outside the shared edit protocol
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

<!-- done: 5 findings, files read: 18 -->
