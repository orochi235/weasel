## A continuous conic handle drag jumps back a full turn at the opposite side
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:199 (angleAt)
- scenario: Drag the angle handle continuously clockwise from 0° through 179° and 181°. The emitted angle jumps from about +179° to −179°, and a full loop back to the starting point restores exactly 0°, so the edit can cancel despite a full turn. The angle should follow the preceding drag sample across the branch cut.
- evidence: read
- severity: low
- size: function
- cause: angle is unwrapped relative to the press instead of the preceding sample
- confidence: sure

## Adding a stop can undo normalization of the pending field edit
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:80 (GradientStops)
- scenario: Type 37% in a stop position field, then press bare track with the draft still open. A caller that rounds positions to tenths and returns the applied paint commits 40%. The insertion captures the proposed list at 37% and uses it to sample the added color and write the entire list. It should sample and append using the applied stop list.
- evidence: read
- severity: medium
- size: line
- cause: insertion snapshots the proposed paint before the caller applies it
- confidence: sure

## A mesh press can move a control outside the circle the pointer hit
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:66 (nearestHandle)
- scenario: Zoom until a smaller mesh control is near a larger corner. Press the visible corner near its edge at a point nearer the control's center but outside the control's painted circle. The overlay starts a drag of the control, even though only the corner was hit. Nearest-center ranking should be limited to handles covering the press.
- evidence: read
- severity: medium
- size: function
- cause: nearest-handle selection ignores the individual hit areas
- confidence: sure

## Out-of-range gradient stops expose invalid slider values
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:42 (stopThumbs)
- scenario: Open a gradient with a stop at −0.5, such as the stops round-tripped in packages/svg/src/paint/gradients.ramp.test.ts. Its handle exposes aria-valuenow of −0.5 with aria-valuemin of 0. The track handle should expose a value within its advertised bounds while the numeric position field preserves the authored offset.
- evidence: read
- severity: low
- size: function
- cause: authored offsets are passed directly to a slider with fixed bounds
- confidence: sure

## Focus from a pending stop commit can land on a different paint owner
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:52 (useFocusAfterCommit)
- scenario: Insert a stop on a three-stop paint and delay applying the change. Before applying it, replace the editor's owner with a different paint whose four stops match the pending result, as can happen with a copied gradient. The previous owner's pending edit focuses and selects a stop on the replacement and can call its onSelectionChange. The pending focus should end at the owner boundary.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: deferred focus is matched by stop content without owner identity
- confidence: sure

## Applied edits lose their focus landing when the caller normalizes every stop color
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:39 (correspondingStops)
- scenario: Add a stop to a gradient stored with named CSS colors. A caller canonicalizes every returned stop color to rgba() while leaving distinct positions in place. The matcher maps every stop by position, then rejects the mapping because none of the color strings stayed the same. The newly inserted handle should become selected and focused.
- evidence: read
- severity: low
- size: function
- cause: an exact color-string match is required even after a complete positional match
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
