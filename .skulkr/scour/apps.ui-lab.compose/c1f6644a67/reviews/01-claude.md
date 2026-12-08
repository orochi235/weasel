## The ui-lab root never clips overflow, so the page can scroll
- where: apps/ui-lab/src/app.css:1 (html, body, #root)
- scenario: anything positioned outside the lab shell, such as a visually hidden input inside an unpositioned label or a popover placed past the viewport, makes the document taller than the viewport, and `scrollTo(0, 5000)` moves the page. A lab root should fill the viewport exactly and never scroll. The rule sets `height: 100%; margin: 0` but leaves out `overflow: hidden`.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/app.css
- size: line
- cause: missing overflow: hidden on root
- confidence: likely

## The open effect card carries over to an unrelated effect after a preset load or an undo
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:73 (EffectsEditor)
- scenario: open card id "2" (for example a "Bites" effect), then load the "rough" preset, which rebuilds the stack with ids 1 and 2 (`presetShape` → `freshEffect(i + 1, …)`). `selected` is still "2", so the new preset's "Spikes" card opens, even though the user never picked it. The same thing happens after undoing past a removal. `selected` is local state keyed by an id the stack reuses; nothing clears it when its effect leaves the list.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/EffectsRow.tsx, apps/ui-lab/src/badge/compose/presets.ts
- size: function
- cause: selection keyed by reused ids, never reconciled with stack
- confidence: likely

## The spline editor's help text misnames the far end axis in quadrant mode
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:163 (OctantSplineEditor)
- scenario: switch the spline base's mode to `quadrant`. The help still says "The end anchors (cream) stay on the cardinal and diagonal axes", but the grid labels the far end "next cardinal (s = 1)" and the far anchor sits on the next cardinal axis, not the diagonal. The text should follow `mode`, as `Grid`'s label does.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: line
- cause: help text hard-codes octant mode
- confidence: sure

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

<!-- done: 3 findings, files read: 13 -->
