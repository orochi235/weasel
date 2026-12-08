## Loading a preset leaves the effect editor's open-card id pointing at a different effect
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:72 (EffectsEditor), apps/ui-lab/src/badge/compose/presets.ts:154 (presetShape)
- scenario: open effect card 2 (id "2") in any stack, then press a preset with two or more effects (e.g. `rough`). `presetShape` renumbers the new stack from 1 (`freshEffect(i + 1, …)`), so `selected` still holds "2" and the preset's second effect (`spikes`) opens with its body showing, though the user never opened it. The same happens after undo/redo replaces the stack. Expected: a stack replaced from outside closes the open card (or keeps it only if the same effect survives).
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/EffectsRow.tsx
- size: function
- cause: local selection keyed by ids the stack's owner reissues
- confidence: likely

## A persisted effect stack holding an effect type the build no longer has crashes the lab on load
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:20 (cardOf)
- scenario: the lab persists config under `storageKey` `ui-lab:badge-compose`; the `effects` leaf is an unvalidated `f.custom`. A stack saved with a type later renamed or removed reaches `badgeEffectZone(effect.type)`, which throws a `RangeError` for an unknown key (unruled.md, 2026-11-24), and `effectSpecs` reads `EFFECT_PARAMS[type]` as `undefined`. The page fails to render until storage is cleared. Expected: unknown effects are dropped (or shown as inert) when read.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/EffectsRow.tsx, apps/ui-lab/src/badge/effects.ts
- size: function
- cause: stored custom value trusted without validation
- confidence: likely

## The editor's help text says the end anchors sit on the cardinal and diagonal axes, wrong in quadrant mode
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:164 (OctantSplineEditor)
- scenario: switch a spline base's `mode` to `quadrant`; the grid labels the far ray "next cardinal (s = 1)", but the help paragraph below still reads "The end anchors (cream) stay on the cardinal and diagonal axes". Expected: the text follows `mode`, as the `Grid` label does.
- evidence: read
- severity: low
- size: line
- cause: static text not keyed on mode
- confidence: sure

## The app root can scroll: html, body and #root lack `overflow: hidden`
- where: apps/ui-lab/src/app.css:1
- scenario: the repo's rule is that a web app's root fills the viewport exactly and never scrolls (`html`, `body`, mount point get `height: 100%`, `margin: 0`, `overflow: hidden`). Here `overflow` is unset, so any absolutely positioned element escaping a pane (e.g. a React Aria visually hidden input in the sidebar's controls) stretches the document and `scrollTo(0, 5000)` moves `scrollY` off 0. Labkit's `Lab.less` sets only `margin: 0` on body.
- evidence: read
- severity: low
- size: line
- cause: missing overflow: hidden on the root chain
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
