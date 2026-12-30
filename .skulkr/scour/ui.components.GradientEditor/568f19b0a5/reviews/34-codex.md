## Stop faces and the ramp disagree on unresolved CSS colors
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:32 (StopFace)
- scenario: A stop uses `var(--accent)` or `currentColor`, both supported by the paint CSS writer. The browser resolves the handle's color in the editor, while the sampled track and the color field show the black fallback. The same stop should have a consistent preview throughout the editor.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopColors.ts
- size: function
- cause: raw CSS color bypasses the ramp's fallback
- confidence: sure

## A stop drag can begin editing a replacement paint after the owner changes
- where: packages/ui/src/components/GradientEditor/useTrackEdit.ts:23 (useTrackEdit)
- scenario: Press a stop on paint A without moving, replace A with paint B of the same kind and stop count using a different `owner`, then move and release. The Slider opens its own drag on press, but the paint edit opens on the first input. The owner change has no paint edit to cancel, so that first input opens an edit of B and commits the drag to B. The press should belong to A and end when A is replaced.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: paint ownership starts later than pointer ownership
- confidence: sure

## Mesh gradients show OKLab selected while rendering in sRGB
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:93 (GradientEditor)
- scenario: Open the Mesh story, which supplies `seedMeshPatch` without `interpolate`. The shared bar selects OKLab through `rampBlend`, while the mesh renderer defaults to RGB. Selecting OKLab when it is already lit produces no change, so the user has to select another space first to enable OKLab.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PaintInput/paintKindEditor.tsx, packages/renderer/src/meshPaint/meshPaint.ts
- size: function
- cause: stop-ramp default used for a mesh
- confidence: sure

## Track insertion can overwrite the applied result of an open color pick
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:122 (GradientStops)
- scenario: Use the editor through PaintInput with a commit handler that normalizes a picked color to a palette color and returns the paint it applied. While a pick is open, press bare track. `canInsert` commits the pick and discards its temporary base. The subsequent insert runs in the same press using the pre-commit render, samples that ramp, and emits a full stop list that can overwrite the normalized color. The insertion should extend the ramp the pick actually left.
- evidence: read
- severity: medium
- size: function
- cause: preflight discards the settled base and commit capture precedes the owner's response
- confidence: sure

## Deferred stop selection can land in a different paint owner
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:53 (useFocusAfterCommit)
- scenario: Add a stop to paint A with a parent that applies edits asynchronously. Before it applies the edit, switch the mounted editor to owner B without moving focus outside, such as through a programmatic selection change. If B has the same stop list as A's pending result, the old intent selects and focuses a stop in B and can send B's selection callback. The pending focus belongs to A.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending landing has no owner identity
- confidence: sure

## An auto-placed stop can be assigned another stop's offset
- where: packages/ui/src/components/GradientEditor/useStopSelection.ts:9 (stopOffsets)
- scenario: Start with the automatic offset convention exercised by `GradientStops.test.tsx`, using stored offsets `[0, NaN, 0.8, 1]`. Move the 80% stop to 0% and then the original 0% stop to 90%. The stored offsets are now `[0.9, NaN, 0, 1]`, and the sampler spreads the implicit stop to 45%. Moving the last stop to 10% makes the sorted offsets `[0, 0.1, 0.45, 0.9]`. The editor reads sorted slot 1 for the implicit stop and draws its handle at 10%, while its color is placed at 45% in the ramp.
- evidence: read
- severity: low
- size: function
- cause: sorted ramp offsets indexed in stored order
- confidence: sure

## Stop insertion loses its focus landing when the caller canonicalizes every color
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:39 (correspondingStops)
- scenario: Add a stop to a gradient whose existing colors are named CSS colors. The parent accepts the edit and stores every stop as canonical six-digit hex for an opaque paint. Every offset still matches, but none of the color strings do, including the inserted eight-digit hex. The matcher discards the offset matches, so the added stop is neither selected nor focused even though its commit was applied.
- evidence: read
- severity: low
- size: function
- cause: matching requires an unchanged color string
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

<!-- done: 7 findings, files read: 20 -->
