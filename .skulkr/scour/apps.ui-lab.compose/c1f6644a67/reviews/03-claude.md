## The spline editor's help says the end anchors sit on the cardinal and diagonal axes, which is wrong in quadrant mode
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:166 (OctantSplineEditor)
- scenario: set a spline base's `mode` to `quadrant` → the grid labels the far ray "next cardinal (s = 1)" (line 81), and the last anchor sits on it, but the help text below still says "The end anchors (cream) stay on the cardinal and diagonal axes". The text should follow `mode`, the way the grid label does.
- evidence: read
- severity: low
- size: line
- cause: static help text ignores `mode`
- confidence: sure

## The lab's root never sets `overflow: hidden`, so the page can scroll
- where: apps/ui-lab/src/app.css:1 (html, body, #root)
- scenario: anything absolutely positioned past the viewport (a popover, a visually hidden input inside an unpositioned label) stretches the document, and `scrollTo(0, 5000)` leaves `scrollY` above 0. The repo's rule for a web app's root is `height: 100%`, `margin: 0` and `overflow: hidden`; the rule here sets only the first two.
- evidence: read
- severity: low
- size: line
- cause: missing `overflow: hidden` on the root
- confidence: likely

## The open effect card is kept by id across a preset load or undo, so an unrelated effect opens
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:72 (EffectsEditor)
- scenario: open card 2 of the stack, then press a preset in the Presets panel. `presetShape` gives the new effects ids 1…n (presets.ts:154), and `selected` is still `"2"`, so the preset's second effect opens without being asked for. Undoing an add, then adding a different type, can do the same. The selection should be dropped, or checked against the stack, when the stack is replaced from outside the editor.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/EffectsRow.tsx
- size: function
- cause: local selection state keyed by reusable ids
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

<!-- done: 3 findings, files read: 13 -->
