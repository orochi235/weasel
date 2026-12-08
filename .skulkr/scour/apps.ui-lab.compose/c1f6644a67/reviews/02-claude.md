# Findings: apps.ui-lab_1

## Preset thumbnails draw the preset raw, but loading one goes through lab defaults and `badgeParams`, so a thumbnail can differ from what a press loads
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:42 (PresetsPanel)
- scenario: the thumbnail passes `preset.baseParams` and `preset.effects` straight to `<Badge>`. A press runs `presetShape` (presets.ts:150), which lays each effect over `effectDefaults` via `freshEffect` and the base over the lab's base defaults, and the stage then sends it through `effectSpecs`/`composedBaseParams` (`badgeParams`, color literals, theme switches). Any param a preset leaves out (for example `sunbeams`' `color`, `offset`, `irregularity`; `rounded-rect`'s `eccentricity` for `pill`) is drawn at `<Badge>`'s internal default in the thumbnail and at the lab's `EFFECT_PARAMS` / `baseParams` default on the stage. The thumbnail and the loaded badge match only while those two default tables agree. A preset color would also reach the thumbnail without `cssColorLiteral`. This is one question answered in two places.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/PresetsPanel.tsx, apps/ui-lab/src/badge/compose/presets.ts
- size: function
- cause: thumbnail bypasses presetShape/effectSpecs pathway
- confidence: likely

## The editor's open effect card survives a preset load and opens an unrelated card
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:72 (EffectsEditor)
- scenario: open effect card 2, then load the preset `rough`. `presetShape` renumbers the effects from 1 (`freshEffect(i + 1, …)`), and `selected` stays `'2'`, so the preset's `spikes` card opens unasked. Loading any preset with fewer effects instead leaves `selected` pointing at no card, and the next "Add effect" gets an id that can collide with it. Nothing resets `selected` when the stack is replaced from outside.
- evidence: read
- severity: low
- size: function
- cause: selection state keyed by reused ids, not reset on external replace
- confidence: likely

## Help text says the end anchors stay on the cardinal and diagonal axes, which is wrong in quadrant mode
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:166 (OctantSplineEditor)
- scenario: with `mode: 'quadrant'`, the editor's own ray label (line 82) calls the far end "next cardinal (s = 1)", but the help paragraph still says "The end anchors (cream) stay on the cardinal and diagonal axes". In that mode no anchor sits on a diagonal axis.
- evidence: read
- severity: low
- size: line
- cause: mode-independent help copy
- confidence: sure

## The app root has no `overflow: hidden`, so the page can scroll
- where: apps/ui-lab/src/app.css:1
- scenario: `html`, `body` and `#root` get `height: 100%; margin: 0` but no `overflow: hidden`. Any content taller than the viewport, or an absolutely positioned element that escapes its pane (the React Aria hidden-input case), scrolls the whole document, where the repo's rule says the root never scrolls and only panes do.
- evidence: read
- severity: low
- size: line
- cause: missing overflow: hidden on root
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

<!-- done: 4 findings, files read: 13 -->
