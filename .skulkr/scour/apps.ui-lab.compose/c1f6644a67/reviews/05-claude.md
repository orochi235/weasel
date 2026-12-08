## The spline editor's help says the end anchors stay on the cardinal and diagonal axes, which is wrong in quadrant mode
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:166 (OctantSplineEditor)
- scenario: set a spline base's `mode` to `quadrant`. The help line still reads "The end anchors (cream) stay on the cardinal and diagonal axes". In this mode the far end is pinned to the next cardinal ray, at s = 1 and π/2, and the editor's own `Grid` labels it "next cardinal (s = 1)" (line 86). The help should name the far axis per mode, as the grid label does.
- evidence: read
- severity: low
- size: line
- cause: help text not mode-aware
- confidence: sure

## A duplicated effect can take the id of a card just removed, and opens because the selection still names that id
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:72 (EffectsEditor)
- scenario: the stack holds effects 1, 2 and 3, with card 3 open (`selected = '3'`). Remove card 3. `nextEffectId` now returns 3, since it is only one past the largest id left. Duplicate card 1: `onDuplicate` gives the copy id `'3'`, `selected` still holds `'3'`, and the copy opens unasked. The same reuse hands a new card a removed card's React key and selection state. Either clear `selected` when its id leaves the stack, or mint ids that never reuse one.
- evidence: read (EffectsRow, effects.ts `nextEffectId`); I did not read whether `EffectList` clears `selected` on remove
- severity: low
- fix: apps/ui-lab/src/badge/compose/EffectsRow.tsx, apps/ui-lab/src/badge/effects.ts
- size: function
- cause: ids reused after removal, selection never pruned
- confidence: likely

## Files read
apps/ui-lab/src/App.tsx
apps/ui-lab/src/app.css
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

<!-- done: 2 findings, files read: 13 -->
