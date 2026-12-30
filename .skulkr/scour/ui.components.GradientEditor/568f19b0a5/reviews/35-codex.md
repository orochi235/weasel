## A bare-track insertion can undo the color pick it just committed
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:119 (canInsert)
- scenario: A controlled caller observes live previews and updates its value on commit. Pick a new color for a stop with the native picker still open, then press bare track. The admission check commits the color into a temporary base that it discards. The Slider invokes insertion in the same event, where the previous render's paint seeds the new list. The second commit restores the old stop color and samples the inserted stop from the old ramp. Both commits should carry the picked color forward.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: the admission check discards the settled insertion base
- confidence: sure

## A blend switch can overwrite the paint the caller returned from a color commit
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:82 (GradientStops)
- scenario: Use PaintInput with an onChange that accepts a gradient stop color pick, normalizes the paint, and returns the normalized value, as PaintInput documents. Click a blend space while a pick remains open. The stop editor tells GradientEditor's color-pick boundary only the submitted paint because its wrapper discards the callback result. The blend-space commit is built from that submitted paint and can undo the normalization. It should change the blend space of the accepted paint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: a commit wrapper drops the applied paint
- confidence: sure

## A registered gradient's blend switch can emit a paint with no kind or geometry
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:147 (renderBody)
- scenario: Edit a mesh through PaintInput with an onChange that clears the paint and returns null when a corner pick finishes. Press a blend-space segment while the native picker is open. Finishing the pick hands null to the switch, which spreads it into an object containing only interpolate and submits that as a Paint. The blend switch should stop when the caller has cleared the paint.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: the switch assumes the applied pick still has a paint
- confidence: sure

## A pending stop edit can move focus and selection on a different paint
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:52 (useFocusAfterCommit)
- scenario: Reuse an editor with a new owner as PaintInput does when the selection changes. Queue a stop addition on a two-stop paint and switch owners before it is applied. If the new paint has three stops matching the old addition, or the same colors at other positions, the old pending intent selects and focuses a stop on the new paint and can report that selection to its caller. A change of owner should discard the pending focus intent.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: the pending focus intent carries no owner identity
- confidence: sure

## A stop with an implicit position breaks nearest-color fallback
- where: packages/ui/src/components/GradientEditor/stopColors.ts:24 (addedStopColor)
- scenario: Use the paint package's supported implicit positions and CSS variable colors together, with stops at NaN, 0.5, and 1 and colors var(--start), red, and blue. Add a stop at 0.9. The editor places the implicit first stop at 0, but the color lookup compares every distance against NaN and copies var(--start). It should use the placed offsets and copy blue.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopColors.ts
- size: function
- cause: the fallback measures raw rather than placed offsets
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

<!-- done: 5 findings, files read: 20 -->
