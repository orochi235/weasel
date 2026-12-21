## A replacement effect stack can revive the previous card selection
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:74 (EffectsEditor)
- scenario: Open the first card in the spiky preset, then load pill and later load spiky again. The selection is masked while pill is loaded, but the old selection remains in state and automatically opens the card in the newly loaded spiky stack. Replacing the stack should clear the previous selection.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: mismatched selection is hidden without clearing it
- confidence: sure

## Preset thumbnails omit the active padding and label formatting
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:53 (PresetsPanel)
- scenario: Set unlinked padding with 40 px on the left, make the label italic, and look at the preset thumbnails. Loading any of them keeps that padding and italic label on the stage, while the thumbnail draws the default padding and an unstyled label. The thumbnail should reflect the badge the current appearance settings produce.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: thumbnail duplicates only part of the stage props
- confidence: sure

## The puzzle tab-size slider offers ineffective values for adjacent sockets
- where: apps/ui-lab/src/badge/baseParams.ts:67 (baseParams)
- scenario: Select the puzzle base and switch its top edge to In while the right edge is In. The slider still offers 25 through 30, but Puzzle.maxTabSize caps adjacent sockets at roughly 24.57, so those steps all draw the same geometry. The control should expose the effective range for the selected edges.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Badge/bases/Puzzle.tsx
- size: design
- cause: fixed slider maximum ignores edge configuration
- confidence: sure

## Grabbing a spline dot off-center makes the anchor jump under the pointer
- where: apps/ui-lab/src/badge/compose/splineActions.ts:94 (splineEditorActions)
- scenario: Grab a visible dot near its rim and drag it slightly outward. The drag writes the current pointer's polar coordinates, including the original offset from the dot center, so even slight movement shifts the dot by that offset. The anchor should move by the drag displacement from its original position.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: drag placement drops the press-to-center offset
- confidence: sure

## Reducing the anchor count during a drag can crash the editor
- where: apps/ui-lab/src/badge/compose/splineActions.ts:94 (splineEditorActions)
- scenario: Start dragging the penultimate dot in a five-anchor curve. While holding it with one touch, use the count slider with another touch to reduce the count to three. The next drag update still uses index 3 as an interior anchor, so dragInterior reads a missing next neighbor and throws. The drag should end safely when its anchor is replaced.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/SplineRow.tsx
- size: design
- cause: captured array index applied to a resized live anchor array
- confidence: likely

## Holding Delete removes successive spline anchors
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:159 (OctantSplineEditor)
- scenario: With eight anchors, focus the second dot and hold Delete slightly past the OS key-repeat delay. Deleting the second dot reuses its focused SVG group for the next dot because groups are keyed by index. Repeated keydowns delete each successor until the curve hits its minimum. One Delete press should remove the focused anchor once.
- evidence: read
- severity: low
- fix:
- size: line
- cause: repeated keydown retriggers deletion in the reused focused group
- confidence: sure

## Keyboard users cannot insert an anchor at a chosen curve position
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:154 (OctantSplineEditor)
- scenario: Tab to a spline anchor and try to add a new one between it and its neighbor while preserving the other positions. The only local insertion gesture is Alt-click, and using the keyboard-accessible count slider instead respaces the whole curve. The editor should offer keyboard insertion without redistributing the existing anchors.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineKeys.ts
- size: design
- cause: insertion has no keyboard route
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
