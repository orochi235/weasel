## Loading a preset with the same effect layout keeps the old card open
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:77 (EffectsEditor)
- scenario: Load spiky and open its Spikes card, then load sun. Both presets have one spikes effect with ID 1, so the old card selection carries over to the replacement even though the editor promises to discard the selection on a preset load.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/PresetsPanel.tsx
- size: design
- cause: effect IDs and types are reused across preset loads
- confidence: sure

## A closed effect card reopens when the stack returns to its previous layout
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:77 (EffectsEditor)
- scenario: Open the sole effect of spiky, load pill, then undo the preset load. The empty stack hides the selected card without clearing the remembered selection, so undo unexpectedly opens the old card again.
- evidence: read
- severity: low
- size: function
- cause: a stack mismatch masks selection without clearing it
- confidence: sure

## Preset thumbnails omit appearance settings that survive loading the preset
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:53 (PresetsPanel)
- scenario: Increase left padding to 30 and enable italic. The preset thumbnails retain their default padding and type, but loading any preset preserves both changes and renders them on the stage. The thumbnails also omit the configured label offset and crawl.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/ComposeInstrument.tsx
- size: function
- cause: the thumbnail only shares the shape projection with the stage
- confidence: sure

## Deleting an anchor during a drag invalidates the drag's saved index
- where: apps/ui-lab/src/badge/compose/splineActions.ts:96 (splineEditorActions)
- scenario: Focus the penultimate dot of the default five-anchor spline, start dragging it with the mouse, and press Delete before releasing. The SVG key handler removes the dot. The held index 3 now denotes the last dot of four, but the ongoing drag still takes the interior branch. Its next move or release reads anchors[4].s in heldS and throws.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: design
- cause: an ongoing gesture uses a positional index across structural edits
- confidence: sure

## Shift-drag help promises a fixed curve position that the action changes
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:201 (SplineHelp)
- scenario: Shift-drag an interior dot on a sloping part of the default spline. The action projects the pointer onto a Cartesian normal through the original dot and converts that point back into polar coordinates. When the normal is oblique to the radial ray, this changes the dot's angle and its displayed s, despite the help saying it will move without moving along the curve.
- evidence: read
- severity: low
- size: line
- cause: the help equates a Cartesian normal with a fixed polar angle
- confidence: sure

## The Valley R slider offers values the quatrefoil silently clips
- where: apps/ui-lab/src/badge/baseParams.ts:14 (QUATREFOIL_PARAMS)
- scenario: Select quatrefoil, set Spike R to 20, then move Valley R from 30 to 40. The control accepts and displays both values, but the base clamps both to 20, so the displayed radius disagrees with the drawn radius. Lowering Lobe R can impose the same hidden limit.
- evidence: read
- severity: low
- size: design
- cause: static slider maximum ignores the two radii that bound the valley
- confidence: sure

## Coincident zero-radius anchors make the earlier dot unreachable by pointer
- where: apps/ui-lab/src/badge/compose/splineActions.ts:51 (anchorAt)
- scenario: Drag two interior anchors inward until both read radius zero. They now draw at the same origin regardless of their s values. Every pointer within the earlier dot's hit radius also hits the later dot if their weights are equal, and the tie always selects the later index. The earlier anchor cannot be moved or removed by pointer while the later one stays there.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: design
- cause: coincident dots have a fixed hit-test winner
- confidence: sure

## Files read

apps/ui-lab/src/badge/baseParams.ts
apps/ui-lab/src/badge/compose/Compose.module.css
apps/ui-lab/src/badge/compose/ComposeInstrument.tsx
apps/ui-lab/src/badge/compose/EffectsRow.tsx
apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css
apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
apps/ui-lab/src/badge/compose/PresetsPanel.tsx
apps/ui-lab/src/badge/compose/SplineRow.tsx
apps/ui-lab/src/badge/compose/composeConfig.ts
apps/ui-lab/src/badge/compose/presets.ts
apps/ui-lab/src/badge/compose/snippet.ts
apps/ui-lab/src/badge/compose/splineActions.ts

<!-- done: 7 findings, files read: 12 -->
